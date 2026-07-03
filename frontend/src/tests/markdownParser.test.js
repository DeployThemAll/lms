import { describe, expect, it, vi } from 'vitest'

vi.mock('@/utils', () => ({
	escapeHTML: (text) =>
		String(text).replace(/[&<>"'`=]/g, (char) => {
			const mapping = {
				'&': '&amp;',
				'<': '&lt;',
				'>': '&gt;',
				'"': '&quot;',
				"'": '&#39;',
				'`': '&#x60;',
				'=': '&#x3D;',
			}
			return mapping[char] || char
		}),
}))

vi.mock('lucide-vue-next', () => ({
	CodeXml: { template: '<i />' },
}))

import { Markdown } from '@/utils/markdownParser'

globalThis.__ = (text) => text

const createMarkdown = (text = '') => {
	const markdown = new Markdown({
		data: { text },
		api: {},
		readOnly: false,
		config: {},
	})

	markdown.wrapper = document.createElement('div')
	markdown.wrapper.textContent = text

	return markdown
}

const createPasteEvent = (text) => ({
	clipboardData: {
		getData: vi.fn((type) => (type === 'text/plain' ? text : '')),
	},
	preventDefault: vi.fn(),
	stopPropagation: vi.fn(),
	stopImmediatePropagation: vi.fn(),
})

describe('Markdown embed paste handling', () => {
	it('converts pasted URL-only lines into embed blocks and focuses the trailing block', () => {
		const markdown = createMarkdown()
		markdown._insertBlocks = vi.fn()
		const event = createPasteEvent(
			'https://www.youtube.com/watch?v=abc123\nhttps://vimeo.com/12345'
		)

		markdown._onNativePaste(event)

		expect(event.preventDefault).toHaveBeenCalled()
		expect(markdown._insertBlocks).toHaveBeenCalledWith(
			[
				{
					type: 'embed',
					data: { source: 'https://www.youtube.com/watch?v=abc123' },
				},
				{
					type: 'embed',
					data: { source: 'https://vimeo.com/12345' },
				},
				{ type: 'markdown', data: { text: '' } },
			],
			{ focusLastBlock: true }
		)
	})

	it('leaves mixed text and URLs to the normal paste flow', () => {
		const markdown = createMarkdown()
		markdown._insertBlocks = vi.fn()
		const event = createPasteEvent(
			'Watch this video:\nhttps://www.youtube.com/watch?v=abc123'
		)

		markdown._onNativePaste(event)

		expect(event.preventDefault).not.toHaveBeenCalled()
		expect(markdown._insertBlocks).not.toHaveBeenCalled()
	})

	it('does not replace existing block text when pasting a URL', () => {
		const markdown = createMarkdown('Existing lesson text')
		markdown._insertBlocks = vi.fn()
		const event = createPasteEvent('https://www.youtube.com/watch?v=abc123')

		markdown._onNativePaste(event)

		expect(event.preventDefault).not.toHaveBeenCalled()
		expect(markdown._insertBlocks).not.toHaveBeenCalled()
	})
})
