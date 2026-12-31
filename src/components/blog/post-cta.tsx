import { Phone } from 'lucide-react'
import HcpBookButton from '@/components/hcp-book-button'

export function PostCta() {
  return (
    <section className="mt-14 rounded-2xl bg-gray-900 px-6 py-10 text-center text-white sm:px-10">
      <h2 className="text-2xl font-bold sm:text-3xl">Want it mounted right the first time?</h2>
      <p className="mx-auto mt-3 max-w-xl text-gray-300">
        Ice Mount&apos;n mounts TVs, soundbars and Samsung Frames across Los Angeles. Book online or call us.
      </p>
      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <HcpBookButton />
        <a
          href="tel:+13238638146"
          className="inline-flex items-center gap-2 rounded-md border border-white/30 px-6 py-3 text-lg font-medium hover:bg-white/10"
        >
          <Phone className="h-5 w-5" aria-hidden /> (323) 863-8146
        </a>
      </div>
    </section>
  )
}
