import { Link } from 'react-router';
import { PageIntro } from '../components/ui';
import { marketPhotos } from '../content/assets';
import { MARKET_ADDRESSES } from '../content/site';

const SOFTWARE = [
  { name: 'DM Sans', role: 'Typeface', licence: 'SIL Open Font License 1.1', href: 'https://fonts.google.com/specimen/DM+Sans' },
  { name: 'Lucide', role: 'Interface icons', licence: 'ISC License', href: 'https://lucide.dev' },
  { name: 'React and React Router', role: 'Interface framework', licence: 'MIT License', href: 'https://react.dev' },
  { name: 'Radix UI', role: 'Accessible dialogs', licence: 'MIT License', href: 'https://www.radix-ui.com' },
  { name: 'Motion', role: 'Animation', licence: 'MIT License', href: 'https://motion.dev' },
  { name: 'Tailwind CSS', role: 'Styling', licence: 'MIT License', href: 'https://tailwindcss.com' },
  { name: 'sharp', role: 'Photo processing', licence: 'Apache License 2.0', href: 'https://sharp.pixelplumbing.com' },
];

export default function Credits() {
  const names = Object.fromEntries(MARKET_ADDRESSES.map((m) => [m.market_id, m.name]));
  return (
    <div className="container-page max-w-4xl">
      <PageIntro eyebrow="Credits" title="Who made what">
        The photos, artwork, and software that power Taichung Night Bites.
      </PageIntro>

      <section aria-labelledby="photos-title" className="mt-4">
        <h2 id="photos-title" className="text-2xl">
          Market photos
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {Object.entries(marketPhotos).map(([id, p]) => (
            <li key={id} className="card overflow-hidden">
              <img src={p.src} width={p.width} height={p.height} alt={p.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="p-4">
                <p className="font-semibold">{names[Number(id)] ?? 'Night market'}</p>
                <p className="text-sm text-muted">{p.credit}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="dish-title" className="mt-12">
        <h2 id="dish-title" className="text-2xl">
          Dish pictures
        </h2>
        <ul className="mt-3 space-y-2 text-muted">
          <li>
            <strong className="text-fg">Cartoon illustrations</strong> on the home page were drawn for this site. They are decorative and do not show any
            stall’s actual food.
          </li>
          <li>
            <strong className="text-fg">Photos on menu items</strong> are uploaded by the owner of each stall. Where a stall has not added a photo yet, you
            will see “Photo coming soon”.
          </li>
        </ul>
      </section>

      <section aria-labelledby="data-title" className="mt-12">
        <h2 id="data-title" className="text-2xl">
          Listings and reviews
        </h2>
        <p className="mt-3 text-muted">
          Stall listings, prices, and reviews in this preview are sample data. Market addresses are shown at street level; hours, transport, and payment
          notes are approximate, so check a current source before you visit.
        </p>
      </section>

      <section aria-labelledby="software-title" className="mt-12">
        <h2 id="software-title" className="text-2xl">
          Software and fonts
        </h2>
        <ul className="mt-4 divide-y divide-line rounded-[16px] border border-line bg-surface">
          {SOFTWARE.map((s) => (
            <li key={s.name} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3">
              <span>
                <a href={s.href} className="link font-semibold" target="_blank" rel="noopener noreferrer">
                  {s.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>{' '}
                <span className="text-muted">· {s.role}</span>
              </span>
              <span className="text-sm text-muted">{s.licence}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-12 text-muted">
        <Link to="/" className="link">
          Back to the home page
        </Link>
      </p>
    </div>
  );
}
