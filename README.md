# Nikaasi Ventures website

Static, hand-coded site built from the approved wireframes ("Nikaasi Ventures website: final copy"). No framework or build step: upload the folder to any static host (Vercel, Netlify, cPanel, S3).

## Pages

| File | Page |
|---|---|
| index.html | Home |
| about.html | About |
| nikaasi-retail.html | Nikaasi Retail overview |
| retail-showrooms.html | Retail & Showrooms |
| offices-coworking.html | Offices & Co-working |
| healthcare-spaces.html | Healthcare Spaces |
| nikaasi-medtech.html | Nikaasi MedTech (coming soon) |
| insights.html | Insights |
| store-launch-checklist.html | Sample blog post |
| partner-with-us.html | Partner with us |
| contact.html | Contact |
| privacy-policy.html | Privacy policy (have a lawyer check it before launch) |
| thank-you.html | Form thank-you page (noindex) |
| 404.html | Not-found page (noindex) |
| projects.html, project-detail.html | Hidden at launch: noindex, not in the menu or sitemap |

The "Talk to us" form is a dialog built into every page (links with `data-talk`). Without JavaScript those links fall back to contact.html.

## Before launch

- **Forms**: set `FORM_ENDPOINT` at the top of `js/site.js` (Formspree, a CRM webhook or your own API). While it is empty, forms validate and go to the thank-you page but send nothing.
- **Photos**: images in `img/` are free-licence Unsplash photos used as stand-ins. Replace them with Nikaasi's own project photos as they become available, keeping the file names or updating the `src`.
- **Founder photo**: the About and Home pages show a monogram panel where Nikhil Khanna's photo goes (`.founder`).
- **Social links**: LinkedIn, Instagram and Facebook links in the footer and About page are `#` until the URLs arrive.
- **URLs**: the SEO notes in the wireframes specify clean URLs (e.g. `/about`). Most hosts serve `about.html` at `/about` with "clean URLs" enabled; also point the host's 404 page at `404.html`.
- **Fonts**: Jost, IBM Plex Sans and IBM Plex Mono load from Google Fonts.

## Nikaasi Live (client progress links)

`admin.html` (team login) and `track.html` (client links) are part of this site. They need a free Supabase database before they work with real data: follow **LIVE-SETUP.md**. Until then, `track.html#demo` and `track.html#demo-rollout` show example links.
