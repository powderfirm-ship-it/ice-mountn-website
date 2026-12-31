import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'

// Article body of a blog post. Tables scroll horizontally on small screens so a
// comparison table never forces the page wider than the viewport.
export function PostBody({ content }: { content: string }) {
  return (
    <div
      className="prose prose-lg prose-gray max-w-none mt-10
        prose-headings:text-gray-900 prose-headings:tracking-tight
        prose-h2:text-2xl sm:prose-h2:text-3xl prose-h2:font-bold prose-h2:mt-14 prose-h2:mb-5
        prose-h3:text-xl prose-h3:font-semibold prose-h3:mt-8
        prose-p:text-gray-700 prose-p:leading-relaxed
        prose-li:text-gray-700
        prose-a:text-blue-700 prose-a:font-medium prose-a:underline-offset-2
        prose-strong:text-gray-900
        prose-blockquote:not-italic prose-blockquote:border-l-4 prose-blockquote:border-blue-600 prose-blockquote:bg-blue-50 prose-blockquote:rounded-r-lg prose-blockquote:py-3 prose-blockquote:px-5 prose-blockquote:text-gray-900
        prose-table:text-base prose-th:bg-gray-100 prose-th:px-3 prose-th:py-2 prose-td:px-3 prose-td:py-2
        prose-img:rounded-xl"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={{
          table: ({ node: _n, ...props }) => (
            <div className="overflow-x-auto -mx-1 my-8">
              <table {...props} className="min-w-[36rem]" />
            </div>
          ),
          a: ({ node: _n, href, ...props }) => {
            const external = typeof href === 'string' && /^https?:\/\//.test(href) && !href.includes('icemountn.com')
            return <a href={href} {...props} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} />
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
