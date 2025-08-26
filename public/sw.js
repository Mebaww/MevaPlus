if (!self.define) {
  let e,
    a = {};
  const i = (i, s) => (
    (i = new URL(i + ".js", s).href),
    a[i] ||
      new Promise((a) => {
        if ("document" in self) {
          const e = document.createElement("script");
          ((e.src = i), (e.onload = a), document.head.appendChild(e));
        } else ((e = i), importScripts(i), a());
      }).then(() => {
        let e = a[i];
        if (!e) throw new Error(`Module ${i} didn’t register its module`);
        return e;
      })
  );
  self.define = (s, c) => {
    const d =
      e ||
      ("document" in self ? document.currentScript.src : "") ||
      location.href;
    if (a[d]) return;
    let n = {};
    const t = (e) => i(e, d),
      r = { module: { uri: d }, exports: n, require: t };
    a[d] = Promise.all(s.map((e) => r[e] || t(e))).then((e) => (c(...e), n));
  };
}
define(["./workbox-bb54ffba"], function (e) {
  "use strict";
  (importScripts("fallback-_Uxy4o3gAGl6DEcevxCgu.js"),
    self.skipWaiting(),
    e.clientsClaim(),
    e.precacheAndRoute(
      [
        {
          url: "/_next/app-build-manifest.json",
          revision: "60d5ec28e129785ba8c4552d4fa07729",
        },
        {
          url: "/_next/static/_Uxy4o3gAGl6DEcevxCgu/_buildManifest.js",
          revision: "8a0a5ef46712ca207e59b059b639d266",
        },
        {
          url: "/_next/static/_Uxy4o3gAGl6DEcevxCgu/_ssgManifest.js",
          revision: "b6652df95db52feb4daf4eca35380933",
        },
        {
          url: "/_next/static/chunks/1255-15f04a30ae2c7791.js",
          revision: "15f04a30ae2c7791",
        },
        {
          url: "/_next/static/chunks/1646.a93085a0445ba909.js",
          revision: "a93085a0445ba909",
        },
        {
          url: "/_next/static/chunks/2426-a05b313b2bb2c7ef.js",
          revision: "a05b313b2bb2c7ef",
        },
        {
          url: "/_next/static/chunks/2619-04bc32f026a0d946.js",
          revision: "04bc32f026a0d946",
        },
        {
          url: "/_next/static/chunks/2647-f8d82e825958f55d.js",
          revision: "f8d82e825958f55d",
        },
        {
          url: "/_next/static/chunks/2663-69cab45d6e090b98.js",
          revision: "69cab45d6e090b98",
        },
        {
          url: "/_next/static/chunks/3238-95319612486ebe8d.js",
          revision: "95319612486ebe8d",
        },
        {
          url: "/_next/static/chunks/3437-77a24fb11942e0cf.js",
          revision: "77a24fb11942e0cf",
        },
        {
          url: "/_next/static/chunks/3621-bd932f994ba63885.js",
          revision: "bd932f994ba63885",
        },
        {
          url: "/_next/static/chunks/4127-35d78e9d1074522e.js",
          revision: "35d78e9d1074522e",
        },
        {
          url: "/_next/static/chunks/4bd1b696-100b9d70ed4e49c1.js",
          revision: "100b9d70ed4e49c1",
        },
        {
          url: "/_next/static/chunks/5125-a5abe52821287f69.js",
          revision: "a5abe52821287f69",
        },
        {
          url: "/_next/static/chunks/5139.e4ff9cc3669129ed.js",
          revision: "e4ff9cc3669129ed",
        },
        {
          url: "/_next/static/chunks/5239-eb77b1a7e712e567.js",
          revision: "eb77b1a7e712e567",
        },
        {
          url: "/_next/static/chunks/5376-04a3d57f5f04927f.js",
          revision: "04a3d57f5f04927f",
        },
        {
          url: "/_next/static/chunks/5547-579072e2bffd46e6.js",
          revision: "579072e2bffd46e6",
        },
        {
          url: "/_next/static/chunks/6093-523c0f24cf0aa77e.js",
          revision: "523c0f24cf0aa77e",
        },
        {
          url: "/_next/static/chunks/6434-9b92a584b6d7382c.js",
          revision: "9b92a584b6d7382c",
        },
        {
          url: "/_next/static/chunks/6443-f1a4d3a1f09ca0f0.js",
          revision: "f1a4d3a1f09ca0f0",
        },
        {
          url: "/_next/static/chunks/6489-6d35c93454e03226.js",
          revision: "6d35c93454e03226",
        },
        {
          url: "/_next/static/chunks/7075-18fb72e0a1464a15.js",
          revision: "18fb72e0a1464a15",
        },
        {
          url: "/_next/static/chunks/7164-7f320ac237882a16.js",
          revision: "7f320ac237882a16",
        },
        {
          url: "/_next/static/chunks/7901-2f50b1c0bc609b82.js",
          revision: "2f50b1c0bc609b82",
        },
        {
          url: "/_next/static/chunks/795d4814-e8078a90317389b7.js",
          revision: "e8078a90317389b7",
        },
        {
          url: "/_next/static/chunks/8234-15242bb46fcf48c6.js",
          revision: "15242bb46fcf48c6",
        },
        {
          url: "/_next/static/chunks/8676-520dd085ab7930e1.js",
          revision: "520dd085ab7930e1",
        },
        {
          url: "/_next/static/chunks/8842-a701e555981b13e7.js",
          revision: "a701e555981b13e7",
        },
        {
          url: "/_next/static/chunks/8961-8eb2d1629b843a9e.js",
          revision: "8eb2d1629b843a9e",
        },
        {
          url: "/_next/static/chunks/9125-8524cb164dd6c0f5.js",
          revision: "8524cb164dd6c0f5",
        },
        {
          url: "/_next/static/chunks/9127-6cbd4cb100c0ce46.js",
          revision: "6cbd4cb100c0ce46",
        },
        {
          url: "/_next/static/chunks/9495-a7acc0abab01c3b1.js",
          revision: "a7acc0abab01c3b1",
        },
        {
          url: "/_next/static/chunks/9745-e09ae0542305a68d.js",
          revision: "e09ae0542305a68d",
        },
        {
          url: "/_next/static/chunks/9829-1d93d6e89556abfa.js",
          revision: "1d93d6e89556abfa",
        },
        {
          url: "/_next/static/chunks/app/_not-found/page-bd7c2a57bc63c0e0.js",
          revision: "bd7c2a57bc63c0e0",
        },
        {
          url: "/_next/static/chunks/app/api/admin/analytics/orders-by-type/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/analytics/revenue/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/analytics/top-dishes/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/invite/create/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/invite/register/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/menu/addons/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/menu/categories/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/menu/dishes/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/menu/modifiers/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/admin/menu/tables/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/auth/%5B...nextauth%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/images/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/invite/%5Btoken%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/kitchen/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/addOns/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/approve/cashier/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/cancel/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/complete/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/create/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/order/serve/%5Bid%5D/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/register/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/waiter/delivery/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/waiter/dishes/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/api/waiter/tables/route-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/cashier/page-be9b769c4ea4fbbc.js",
          revision: "be9b769c4ea4fbbc",
        },
        {
          url: "/_next/static/chunks/app/invite/email/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/invite/register/page-9755b8bc279d3633.js",
          revision: "9755b8bc279d3633",
        },
        {
          url: "/_next/static/chunks/app/kitchen/page-cff01873d46e4273.js",
          revision: "cff01873d46e4273",
        },
        {
          url: "/_next/static/chunks/app/layout-c25d7eb7063ef0b1.js",
          revision: "c25d7eb7063ef0b1",
        },
        {
          url: "/_next/static/chunks/app/login/page-a0d597a6840d67eb.js",
          revision: "a0d597a6840d67eb",
        },
        {
          url: "/_next/static/chunks/app/manager/layout-9268994626596257.js",
          revision: "9268994626596257",
        },
        {
          url: "/_next/static/chunks/app/manager/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/owner/dashboard/page-de9b9949658a6d49.js",
          revision: "de9b9949658a6d49",
        },
        {
          url: "/_next/static/chunks/app/owner/inventory/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/owner/layout-8c491c2e6b4e1aaa.js",
          revision: "8c491c2e6b4e1aaa",
        },
        {
          url: "/_next/static/chunks/app/owner/menu/addons/page-bde21309bb120f08.js",
          revision: "bde21309bb120f08",
        },
        {
          url: "/_next/static/chunks/app/owner/menu/categories/page-80250a308d348a78.js",
          revision: "80250a308d348a78",
        },
        {
          url: "/_next/static/chunks/app/owner/menu/page-e004f5d90481f2b6.js",
          revision: "e004f5d90481f2b6",
        },
        {
          url: "/_next/static/chunks/app/owner/menu/tables/page-a8de7d426ac07ea3.js",
          revision: "a8de7d426ac07ea3",
        },
        {
          url: "/_next/static/chunks/app/owner/team/members/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/owner/team/page-27ff08125b5e258c.js",
          revision: "27ff08125b5e258c",
        },
        {
          url: "/_next/static/chunks/app/owner/team/permissions/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/page-92dd1295b72c7d8a.js",
          revision: "92dd1295b72c7d8a",
        },
        {
          url: "/_next/static/chunks/app/register/page-0d219411fffbf108.js",
          revision: "0d219411fffbf108",
        },
        {
          url: "/_next/static/chunks/app/unauthorized/page-b92e5b11cb650bbb.js",
          revision: "b92e5b11cb650bbb",
        },
        {
          url: "/_next/static/chunks/app/waiter/delivery/page-504778a4fd1588f4.js",
          revision: "504778a4fd1588f4",
        },
        {
          url: "/_next/static/chunks/app/waiter/page-cd179a8e2b220c1a.js",
          revision: "cd179a8e2b220c1a",
        },
        {
          url: "/_next/static/chunks/app/waiter/settings/page-9ff31d2850072320.js",
          revision: "9ff31d2850072320",
        },
        {
          url: "/_next/static/chunks/app/waiter/tables/page-9015fe75b14912cd.js",
          revision: "9015fe75b14912cd",
        },
        {
          url: "/_next/static/chunks/framework-0907bc41f77e1d3c.js",
          revision: "0907bc41f77e1d3c",
        },
        {
          url: "/_next/static/chunks/main-1eb5617e755fbf53.js",
          revision: "1eb5617e755fbf53",
        },
        {
          url: "/_next/static/chunks/main-app-efe5d70af4be74eb.js",
          revision: "efe5d70af4be74eb",
        },
        {
          url: "/_next/static/chunks/pages/_app-e8b861c87f6f033c.js",
          revision: "e8b861c87f6f033c",
        },
        {
          url: "/_next/static/chunks/pages/_error-c8f84f7bd11d43d4.js",
          revision: "c8f84f7bd11d43d4",
        },
        {
          url: "/_next/static/chunks/polyfills-42372ed130431b0a.js",
          revision: "846118c33b2c0e922d7b3a7676f81f6f",
        },
        {
          url: "/_next/static/chunks/webpack-f5ab5a054dde8e5b.js",
          revision: "f5ab5a054dde8e5b",
        },
        {
          url: "/_next/static/css/f4054345e8e0da1d.css",
          revision: "f4054345e8e0da1d",
        },
        {
          url: "/_next/static/media/034d78ad42e9620c-s.woff2",
          revision: "be7c930fceb794521be0a68e113a71d8",
        },
        {
          url: "/_next/static/media/0484562807a97172-s.p.woff2",
          revision: "b550bca8934bd86812d1f5e28c9cc1de",
        },
        {
          url: "/_next/static/media/29a4aea02fdee119-s.woff2",
          revision: "69d9d2cdadeab7225297d50fc8e48e8b",
        },
        {
          url: "/_next/static/media/29e7bbdce9332268-s.woff2",
          revision: "9e3ecbe4bb4c6f0b71adc1cd481c2bdc",
        },
        {
          url: "/_next/static/media/8888a3826f4a3af4-s.p.woff2",
          revision: "792477d09826b11d1e5a611162c9797a",
        },
        {
          url: "/_next/static/media/a1386beebedccca4-s.woff2",
          revision: "d3aa06d13d3cf9c0558927051f3cb948",
        },
        {
          url: "/_next/static/media/b957ea75a84b6ea7-s.p.woff2",
          revision: "0bd523f6049956faaf43c254a719d06a",
        },
        {
          url: "/_next/static/media/c3bc380753a8436c-s.woff2",
          revision: "5a1b7c983a9dc0a87a2ff138e07ae822",
        },
        {
          url: "/_next/static/media/db911767852bc875-s.woff2",
          revision: "9516f567cd80b0f418bba2f1299ed6d1",
        },
        {
          url: "/_next/static/media/eafabf029ad39a43-s.p.woff2",
          revision: "43751174b6b810eb169101a20d8c26f8",
        },
        {
          url: "/_next/static/media/f10b8e9d91f3edcb-s.woff2",
          revision: "63af7d5e18e585fad8d0220e5d551da1",
        },
        {
          url: "/_next/static/media/fe0777f1195381cb-s.woff2",
          revision: "f2a04185547c36abfa589651236a9849",
        },
        { url: "/_offline", revision: "_Uxy4o3gAGl6DEcevxCgu" },
        {
          url: "/apple-touch-icon-precomposed.png",
          revision: "dbbefa023479419f084cbdf4f1825c01",
        },
        {
          url: "/apple-touch-icon.png",
          revision: "dbbefa023479419f084cbdf4f1825c01",
        },
        { url: "/file.svg", revision: "d09f95206c3fa0bb9bd9fefabfd0ea71" },
        { url: "/globe.svg", revision: "2aaafa6a49b6563925fe440891e32717" },
        {
          url: "/icon512_maskable.png",
          revision: "dbbefa023479419f084cbdf4f1825c01",
        },
        {
          url: "/icon512_rounded.png",
          revision: "2c1114ba5c790903b4080816debde188",
        },
        {
          url: "/images/avif/beyaynet.avif",
          revision: "80c1a6894be30c82bae4118e7487de98",
        },
        {
          url: "/images/avif/buna.avif",
          revision: "0b91115c68864a35e4867433f6f8ee2d",
        },
        {
          url: "/images/avif/doro-wot.avif",
          revision: "935b83b93940cf19ea10f150f6488a6a",
        },
        {
          url: "/images/avif/dorowot.avif",
          revision: "3d36d3a6a35479788b9af497e6ce220b",
        },
        {
          url: "/images/avif/dulet.avif",
          revision: "7737417767d8d3dbac36c1b955ed2c52",
        },
        {
          url: "/images/avif/ferfir.avif",
          revision: "5c892fb657f5c47e99300ae412902db6",
        },
        {
          url: "/images/avif/ferfirbeenkulal.avif",
          revision: "1b54a69d1ed5d1b1c287b6727abf6d90",
        },
        {
          url: "/images/avif/genfo.avif",
          revision: "013688bfc3d09ad197ae13d3e094d5fa",
        },
        {
          url: "/images/avif/kitfo.avif",
          revision: "7ba0484075b3133afeb4b3ce6c9aa26b",
        },
        {
          url: "/images/avif/pizza.avif",
          revision: "a21df8a20e75b021a2d268be9a4e9e8a",
        },
        {
          url: "/images/avif/ruz be asa.avif",
          revision: "6a8af8b11dd3834e6c82489101ec88b7",
        },
        {
          url: "/images/avif/sambusa.avif",
          revision: "b3296bbe25319f63e84536795a7bd289",
        },
        {
          url: "/images/avif/sheklatibs.avif",
          revision: "c42beab47c3634c770cd5610fa1294c2",
        },
        {
          url: "/images/avif/shewarma.avif",
          revision: "22e29a96eb198ff6787ec4ff4cbd8e60",
        },
        {
          url: "/images/avif/shiro.avif",
          revision: "499720dbbf98dc3520f1041cb1ef4866",
        },
        {
          url: "/images/avif/spaghetti tomato sauce.avif",
          revision: "c2a5ab77b06bd0a937b4fa1c66984259",
        },
        {
          url: "/images/avif/tibs.avif",
          revision: "d0aa6b9f5fbad3c4b054eefe401e766b",
        },
        {
          url: "/images/logo/logo.jpg",
          revision: "c6fbe854416f0df6a3cae85f8a6abdbe",
        },
        { url: "/manifest.json", revision: "1bb35461d19eef387e324f20058ec01c" },
        { url: "/next.svg", revision: "8e061864f388b47f33a1c3780831193e" },
        { url: "/vercel.svg", revision: "c0af2f507b369b085b35ef4bbe3bcf1e" },
        { url: "/window.svg", revision: "a2760511c65806022ad20adf74370ff3" },
      ],
      { ignoreURLParametersMatching: [] }
    ),
    e.cleanupOutdatedCaches(),
    e.registerRoute(
      "/",
      new e.NetworkFirst({
        cacheName: "start-url",
        plugins: [
          {
            cacheWillUpdate: async ({
              request: e,
              response: a,
              event: i,
              state: s,
            }) =>
              a && "opaqueredirect" === a.type
                ? new Response(a.body, {
                    status: 200,
                    statusText: "OK",
                    headers: a.headers,
                  })
                : a,
          },
          { handlerDidError: async ({ request: e }) => self.fallback(e) },
        ],
      }),
      "GET"
    ),
    e.registerRoute(
      /^\/waiter\/?.*/,
      new e.NetworkFirst({
        cacheName: "pages-cache",
        networkTimeoutSeconds: 5,
        plugins: [
          new e.ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 86400 }),
          { handlerDidError: async ({ request: e }) => self.fallback(e) },
        ],
      }),
      "GET"
    ),
    e.registerRoute(
      /^.*\/$/,
      new e.StaleWhileRevalidate({
        cacheName: "all-pages",
        plugins: [
          new e.ExpirationPlugin({ maxEntries: 50 }),
          { handlerDidError: async ({ request: e }) => self.fallback(e) },
        ],
      }),
      "GET"
    ));
});
