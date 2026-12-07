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
    liberlandUrl: 'https://liberland.org/'
  },

  // Option 1 — free data for Liberland citizens and e-residents.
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

  // Option 2 — Atli Global Plus. One button per plan, straight to Atli's
  // checkout with the plan selected:
  //   purchaseUrl + '?destination=' + plan.destination + '&referral=' + code
  // Plan ids come from heyatli.com/esim-global-plus (checked 7 Dec 2026).
  globalPlan: {
    purchaseUrl: 'https://heyatli.com/my/purchase',
    code: 'LIBERLANDGLOBAL',
    destinations: 113,
    plans: [
      { dataGb: 30, days: 365, destination: '431da2e0-d5ee-4b51-bd43-cd2db5ae44c1' },
      { dataGb: 50, days: 365, destination: '34b2fe89-207f-45a2-a7d0-0dfd1429961c' }
    ]
  },

  site: {
    basePath: '/mobile/',
    previewUrl: 'https://liberlandlimited.com/mobile/',
    productionUrl: 'https://libercom.ll.land/',
    // Leave null until libercom.ll.land serves this site.
    canonicalUrl: null
  }
};
