# SAVANE Residences: website and 3D building explorer

A portfolio concept by **INVITÉ Studio**. SAVANE is a fictional residential development in Tbilisi, Georgia, not a real commissioned project. Every residence, status, view and price is demo data. The forms validate and show a confirmation but send and store nothing. WhatsApp is the only real contact action.

## Run locally

Plain HTML, CSS and JavaScript. No build step and no npm dependencies.

```
node serve.js
```

Then open http://localhost:5173.

The 3D view must be served over http. If you open `index.html` straight from disk, the browser blocks the module and the façade and list views remain usable. Three.js r160 is self-hosted in `assets/vendor/three/`.

## How the live pages are built

- `tools/build-pages.js` generates `index.html`, `bina.html` and their `en/` versions. Edit text there, then run `node tools/build-pages.js`. Do not edit the HTML by hand.
- `css/site.css` holds the design system. The palette is at the top: stone, sand, olive, charcoal, bronze.
- `js/app.js` runs both pages: filters, floor selector, façade, list, apartment card, calculator and form.
- `js/tower3d.js` is the 3D building. On desktop it loads when the section is near the viewport and replaces the façade once ready. On phones, with data saver or with reduced motion it loads only when "3D" is pressed.
- `tools/grade-assets.py` prepares `facade-*`, `glazing-*`, `sky-*` and `travertine-512` in `assets/img` from the original renders. Run it only when a source image changes.

The sections below describe the previous version of the site and the files kept from it.

## Page structure

1. Hero, with "Explore residences" and "Book a Private Consultation"
2. About SAVANE: headline, short intro, photo and four principles
3. Architecture: intro, exterior render, materials
4. Residences: three type cards and a compact row of four concept plans (plan D is the penthouse concept)
5. 3D building explorer
6. Find an apartment: filters by bedrooms, size, floor and status. Results appear only once a filter is chosen (or "Show all" is pressed), six at a time, showing number, type, floor, area and status. Orientation and view are in the detail panel.
7. Interiors: gallery and 360° tour placeholder
8. Amenities: intro and the interactive amenities list
9. Location
10. Contact: compact band with direct contacts beside the enquiry form

Header navigation: Residences, Explorer, Interiors, Amenities, Location, Contact.

## Where to change things

| What | File |
|---|---|
| WhatsApp number, sales email, sales phone | `js/config.js` |
| Default language | `js/config.js` → `DEFAULT_LANGUAGE` (`"en"` or `"ge"`) |
| 360° panorama | `js/config.js` → `TOUR_360.src` |
| Apartment inventory | `data/apartment_inventory_demo.json`, then `node tools/import-inventory.js` |
| Residence types, plans, interior images, gallery, 3D naming | `js/data.js` |
| All text, English and Georgian | `js/i18n.js` |
| Styles | `css/main.css` (palette tokens at the top; section 21 is the explorer, gallery and tour) |
| Page behaviour | `js/main.js` |
| 3D and panorama viewers | `js/explorer3d.js` |

`js/config.js` holds placeholders only: `WHATSAPP_NUMBER` is `995XXXXXXXXX`, the email ends in `.example`, and the phone is `+995 (000) 00 00 00`. While the number is a placeholder, WhatsApp buttons still open WhatsApp with the message filled in and let the visitor choose the recipient. No keys or secrets are used anywhere.

## Components

| Component | Where | Notes |
|---|---|---|
| Apartment data | `js/data.js` | Single source for every list, card, panel and message |
| Inventory import | `tools/import-inventory.js` | Rewrites the generated block in `js/data.js` from a JSON file |
| 3D viewer | `js/explorer3d.js` | GLB loading, orbit controls, floor and apartment picking, labels |
| Explorer panel | `js/main.js` → `initExplorer` | Floor rail, type filter, conceptual floor plan, apartment chips, summary |
| 2D fallback | `js/main.js` → `buildElevation` | Clickable building elevation, used when 3D can't run |
| Apartment detail panel | `js/main.js` → `initDrawer` | Plan, interior visual, facts, orientation compass, view, key plan, CTAs |
| Floor plan viewer | `js/main.js` → `initLightbox` | Full screen, click to zoom, keyboard and Esc support |
| Interiors gallery | `js/main.js` → `initGallery` | Grouped tabs, previous and next, thumbnails, full-size view |
| 360° tour | `js/explorer3d.js` → `initTour` | Panorama viewer that only starts when a real image is configured |
| Request modal | `js/main.js` → `initBooking` | Three intents: consultation, apartment details, floor plan |
| Contact form | `js/main.js` → `initContact` | Includes "What would you like to receive?" |
| WhatsApp messages | `js/main.js` → `messageFor` | Built from context and language |

## How the 3D explorer works

1. `explorer3d.js` loads `assets/models/savane-building.glb`. The supplied model is Z-up, so the viewer works out which way the floors stack and stands it upright.
2. It finds floors by object name, `Floor_01_*` to `Floor_08_*`, and builds a selectable volume for each one.
3. It looks for apartment objects named `Unit_{unit_number}`, for example `Unit_0502`. The supplied model has none, so the viewer draws **conceptual apartment volumes** on the selected floor instead. They are placed by orientation (North, East, South, West) from `CONCEPT_LAYOUT` in `js/data.js`, coloured by status and labelled with their numbers. The viewer badge and the note under the explorer both say this is a concept massing model and not surveyed unit boundaries.
4. Visitors drag to rotate, scroll or pinch to zoom, and click a floor in the model or on the floor rail beside it. The selected floor is outlined, its apartments appear with number labels, and the panel shows the floor plan, a type filter and the apartments as chips.
5. Clicking an apartment (3D volume, label, plan or chip) shows a summary. "View residence" opens the full detail panel.
6. `main.js` owns the state (floor, apartment, type filter). The 3D viewer only renders it, through `window.SAVANE_BRIDGE`. The 2D plan, rail and summary work with or without 3D.
7. A loading state shows while the model downloads. If WebGL is missing, the model fails, or the module doesn't report within 15 seconds, the viewer switches to the 2D elevation with a message saying why.
8. The render loop runs only while the explorer is on screen. With reduced motion turned on, camera moves are instant and damping is off.

**To add real apartment geometry later:** export the model with one object per apartment named `Unit_{unit_number}`, matching `unit_number` in the inventory (see `data/3d_unit_mapping_schema.json`). The viewer then uses those objects for picking, highlighting and labels and stops drawing the conceptual volumes. No code change is needed. The naming patterns live in `DATA.MODEL` in `js/data.js`.

## Apartment data

Each apartment has: `id`, `apartmentNumber`, `floor`, `type`, `area`, `bedrooms`, `bathrooms`, `price`, `availability`, `orientation`, `view`, `floorPlan`, `interiorImages`, `contactLink`.

- 32 apartments on 8 floors, 4 per floor (1BR, 2BR ×2, 3BR), from `data/apartment_inventory_demo.json`.
- All records are marked "FICTIONAL DEMO". Areas, views and statuses are shown exactly as supplied; nothing was invented.
- `price` is `null` for every apartment because the inventory only says "Price on request". The site shows "Price on request".
- Status: "Demo Available" becomes Available, "Demo Reserved" becomes Reserved. Records whose availability field holds "Price on request" are shown as **On request**.
- Views carry "(illustrative)" in the data, and the panel repeats that view descriptions are illustrative.
- `contactLink` is empty. When set, an apartment's WhatsApp button uses it instead of the generated link.

To update the inventory, edit the JSON (or export a new one in the same shape) and run:

```
node tools/import-inventory.js
node tools/import-inventory.js path/to/other-inventory.json
```

## Calls to action

| Button | Opens |
|---|---|
| Book a Private Consultation (hero, header, contact, footer, phone bar) | Request modal, consultation intent |
| Request Apartment Details (type cards, summary, detail panel) | Request modal, details intent, apartment or type preselected |
| Request Floor Plan (plan cards, detail panel) | Request modal, floor plan intent |
| WhatsApp Inquiry (everywhere) | WhatsApp with a prefilled message |
| Contact Sales (contact form) | Demo confirmation, WhatsApp follow-up |

WhatsApp messages include the selected apartment number, in the active language. For example: "Hello, I would like to receive more information about Apartment 0502 at SAVANE Residences." The floor plan button sends "…the floor plan for Apartment 0502…".

## Floor plan images

The full-size plan PNGs in `assets/images/` open in the full-screen viewer. The three-bedroom and penthouse plans had the old "AURELIA" logo printed in their top-left corner; in those two files the word was replaced with "SAVANE" (same position, size and letter spacing). Nothing else in the artwork changed, and the untouched originals are kept in `assets/source/plans-original/`, which the site doesn't use or load. Cards, the explorer summary and the detail panel show 1200 px JPEG previews of the same uncropped images from `assets/images/plan-previews/` (about 125 KB each), so nothing heavy downloads until someone enlarges a plan. If you replace a plan PNG, export a matching preview with the same file name and a `.jpg` extension.

## Link previews

`index.html` includes Open Graph tags for link previews in chat apps and social posts. Once the site has a domain, change `og:image` to an absolute URL, such as `https://your-domain/assets/images/hero-architecture.jpg`, since some platforms ignore relative image paths.

## Labelling of concept content

- Floor plans carry a "Concept plan" tag and a note that they are not official architectural drawings. The areas printed on the plan images differ from the inventory, so the note says they are illustrative and points to the residence list.
- One and two bedroom images are tagged "Reference visual" (the package has no interiors for those types). The three bedroom image is tagged "Type visual".
- The 3D model is labelled "Concept massing model".
- The 360° section is a labelled placeholder. No static image is presented as a tour.
- The penthouse is shown as a design concept that is not part of the inventory.
- Contact details are marked as placeholders.

## Conflicts found in the asset package

| Issue | How the site handles it |
|---|---|
| The inventory has no penthouse, but the package includes a penthouse plan | Kept as a "Penthouse concept" outside the inventory, with no unit link or figures |
| Areas printed on the plan PNGs don't match the inventory | Plans labelled as concept references; inventory figures are used everywhere |
| Floor schematic SVGs don't match the inventory's types per floor | Not displayed; the explorer draws its own conceptual layout by orientation |
| No 1BR or 2BR interior renders | General reference visuals, clearly tagged |
| "Price on request" appears in the availability column for some records | Treated as an "On request" status |
| Plan files A and B have reversed names (`06_…Type_A` shows Type B artwork) | The site follows the artwork labels |
| The GLB has no surface normals | The viewer computes them on load |

## Missing assets

These would replace placeholders or concept content:

- Apartment geometry in the GLB (`Unit_{unit_number}` objects), for exact apartment shapes in 3D
- Verified inventory: real areas, statuses, orientations, views and prices
- Interior renders for the one and two bedroom types
- Official floor plans that match the inventory (the 3BR plan exists as PNG only; the 1BR and 2BR package SVGs conflict with the data)
- A 2:1 equirectangular panorama for the 360° tour
- Real WhatsApp number, sales email and phone
- Real social media links

## Languages

The EN / GE switch changes every visible string without a reload and is remembered in the browser. That includes the explorer, labels, status messages, gallery captions, forms, validation and WhatsApp messages. Georgian sets `<html lang="ka">` and switches to FiraGO and Noto Sans Georgian. The copy is written in an informal contemporary voice (შენ), not translated line by line.

## Accessibility and motion

- Floor rail buttons support arrow keys; plan units are focusable and open with Enter.
- The detail panel, request modal and lightbox trap focus and close with Esc.
- Motion is limited to fades, short reveals and camera moves, and all of it respects `prefers-reduced-motion`.
