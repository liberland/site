/*
 * LiberCom — the ONE place to change codes, links and launch status.
 * ---------------------------------------------------------------------------
 * index.html and app.js repeat none of these values: app.js builds every
 * button and fills in every label from here. Edit, commit, merge to master;
 * the Pages deploy publishes it. No build step. Plain ES5 on purpose.
 */
window.LIBERCOM_CONFIG = {
  brand: {
    name: 'LiberCom',
    partnerName: 'Atli',
    partnerUrl: 'https://heyatli.com/',
    partnerTermsUrl: 'https://heyatli.com/terms',
    partnerPrivacyUrl: 'https://heyatli.com/privacy',
    liberlandUrl: 'https://liberland.org/',
    // Shown in the footer.
    registeredOffice: 'LiberCom, Liberty Island 1, 1100 Liberland'
  },

  // Option 2 — free data for Liberland citizens and e-residents.
  // They sign in to Atli with the same email address they use on liberland.org.
  freeData: {
    // false shows "Coming soon" instead of the button.
    enabled: true,
    dataGb: 1,
    // Atli's sign-in page ("My eSIMs"). Must be https.
    url: 'https://heyatli.com/my/esims',
    // Added as ?referral=… so Atli can attribute the visit to Liberland.
    referral: 'LIBERLAND'
  },

  // Option 1 — Atli Global Plus. One button per plan, straight to Atli's
  // checkout with the plan selected:
  //   purchaseUrl + '?destination=' + plan.destination + '&referral=' + code
  // Plan ids come from heyatli.com/esim-global-plus (checked 7 Dec 2026).
  // price: Atli's list price from the same page. Atli can change it:
  // re-check before editing (README → "Prices"), and update pricesCheckedOn.
  // discountedPrice: the price at Atli's checkout with the code (shown big on
  // the button, list price struck through). Leave it out to show the list price.
  //   30 GB: $52.00 seen in Atli's checkout with LIBERLANDGLOBAL (11 Dec 2026).
  //   50 GB: $80.00 worked out the same way (20% off); not yet seen in checkout.
  globalPlan: {
    purchaseUrl: 'https://heyatli.com/my/purchase',
    code: 'LIBERLANDGLOBAL',
    destinations: 113,
    currency: 'USD',
    discountPercent: 20,
    pricesCheckedOn: '2026-12-07',
    plans: [
      { dataGb: 30, days: 365, price: 64.99, discountedPrice: 52.00, destination: '431da2e0-d5ee-4b51-bd43-cd2db5ae44c1' },
      { dataGb: 50, days: 365, price: 99.99, discountedPrice: 80.00, destination: '34b2fe89-207f-45a2-a7d0-0dfd1429961c' }
    ]
  },

  // Side note — our own Starlink Wi-Fi on Liberty Island, paid monthly.
  // Subscribers get a monthly utility bill.
  starlink: {
    pricePerMonth: 30,
    currency: 'EUR',
    // Photos shown under the note. Put the files in assets/starlink/ and list them here, e.g.
    //   { src: 'assets/starlink/treehouse-1.webp', alt: 'People on the treehouse on Liberty Island' }
    // Empty: no photos, just the note.
    photos: [
      { src: 'assets/starlink/treehouse.webp', alt: 'People on a treehouse on Liberty Island, with the Liberland flag' }
    ]
  },

  // Section 3 — Atli's embeddable plan finder ("the panel").
  widget: {
    enabled: true,
    scriptUrl: 'https://embed.heyatli.com/embed.js',
    // Atli's "Liberty" partner theme, made after liberland.org.
    cssUrl: 'https://embed.heyatli.com/themes/liberty.css',
    referral: 'LIBERLAND',
    theme: 'light',
    themePriority: 'widget',
    // A link to Atli replaces the panel if it has not answered after this long in view.
    fallbackAfterMs: 15000
  },

  site: {
    basePath: '/mobile/',
    previewUrl: 'https://liberlandlimited.com/mobile/',
    productionUrl: 'https://libercom.ll.land/',
    // Leave null until libercom.ll.land serves this site.
    canonicalUrl: null
  }
};
