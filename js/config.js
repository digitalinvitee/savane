/* ==========================================================================
   SAVANE Residences · Site configuration
   ========================================================================== */

window.SAVANE_CONFIG = {
  /* WhatsApp number for every WhatsApp button and enquiry follow-up.
     International format, digits only: no "+", spaces or dashes.
     Example for a Georgian mobile: "995555123456".

     PLACEHOLDER: replace before publishing. While it stays a placeholder,
     WhatsApp opens with the prefilled message and lets the visitor choose
     the recipient, instead of failing on an invalid number. */
  WHATSAPP_NUMBER: "995XXXXXXXXX",

  /* Sales contact details shown on the page. Placeholders: replace with the
     real sales office details. They are displayed only, never submitted. */
  SALES_EMAIL: "sales@savane-residences.example",
  SALES_PHONE_DISPLAY: "+995 (000) 00 00 00",

  /* Language shown on first visit: "en" (English) or "ge" (Georgian).
     A visitor's own choice is remembered in their browser after that. */
  DEFAULT_LANGUAGE: "en",

  /* Developer section (#developer). Leave a value empty or null to show a
     labelled placeholder. Numbers only for stats, e.g. years: 12, sqm: 185000.
     profilePdf: link to the company profile, e.g. "assets/docs/company-profile.pdf". */
  COMPANY: {
    name: "",
    stats: { years: null, projects: null, sqm: null, residences: null },
    profilePdf: ""
  },

  /* 360° tour. Leave src empty until a real asset exists; the section then
     shows a clearly labelled placeholder.
     - type "panorama": a 2:1 equirectangular image, e.g. assets/tour/living.jpg
     The viewer needs the site to be served over http (node serve.js). */
  TOUR_360: {
    type: "panorama",
    src: "",
    captionEn: "",
    captionGe: ""
  }
};
