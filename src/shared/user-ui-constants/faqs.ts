/* eslint-disable */
// @generated — synced from the web repo (apps/user-ui/src/constants/faqs.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Site FAQs — ONE source for the homepage FAQ (the 12 marked `home`) and the
 * /faq page (all 100, grouped). Approved copy, 9 Nov 2026.
 *
 * Answers may carry links as [text](/path) or [text](https://…); the pages
 * render them as links and the FAQPage JSON-LD gets the plain text
 * (`faqPlainText`), so markup and page always say the same thing.
 *
 * House rules: no fixed prices (point to the rate list / calculator), say
 * "seller" not "dealer", imported stones are "imported" with no country named.
 * Payment, refund and delivery answers must match /guarantee — check it when
 * editing them. Tested in faqs.test.ts.
 */

export interface Faq {
  q: string;
  a: string;
  /** Shown (and marked up) on the homepage; /faq shows it but does not mark it up again. */
  home?: boolean;
  /** Marked up on that page only (it answers with live numbers); still SHOWN here. */
  markupOn?: 'rate-list';
}
export interface FaqGroup {
  id: string;
  title: string;
  items: Faq[];
}

const WA = '[WhatsApp 0317 9758202](https://wa.me/923179758202)';

export const FAQ_GROUPS: FaqGroup[] = [
  {
    id: 'buying',
    title: 'About StoneMarket, buying and ordering',
    items: [
      { home: true, q: 'What is StoneMarket?', a: "StoneMarket (stonemarket.pk) is Pakistan's video-first marketplace for the whole stone industry: \"Har pathar, aik jagah\". In one place you can buy marble, granite, onyx, travertine and Chakwal stone, stone furniture and decor, quarry blocks and stone machinery, and book services such as fixing and polishing, all from verified sellers. Every listing is filmed on video at the seller's factory, and every order runs through StoneMarket with a [buyer guarantee](/guarantee), for homes, high-rises, commercial projects and farmhouses across Pakistan." },
      { home: true, q: 'Where can I buy marble and granite in Islamabad and Rawalpindi?', a: 'StoneMarket lists verified sellers in Islamabad (I-9, Sangjani), Rawalpindi (Westridge), Taxila, Hattar and Peshawar, and sellers across Pakistan. [Browse by stone or city](/search), watch the slab video, and send a message; we confirm the rate and availability with the seller for you.' },
      { home: true, q: 'How do I order stone through StoneMarket?', a: 'Watch the listing video, send a message with your area in square feet, and we confirm price and availability with the seller. You pay 50% to confirm the order and the balance on dispatch.' },
      { home: true, q: 'Is it safe to order marble online from StoneMarket?', a: "Yes. Every seller is verified, every listing is reviewed before it goes live, and you see the actual stone on video. Payments go only to StoneMarket's official company bank account, and orders are covered by the [buyer guarantee](/guarantee)." },
      { home: true, q: 'Is my advance payment refundable?', a: 'Your 50% advance is fully refundable, minus only actual transaction charges, until work on your order starts. We tell you before work begins; after that the advance is non-refundable.' },
      { q: 'Which bank account should I pay into?', a: 'Pay only into StoneMarket\'s official company account, "STONE MARKET DIGITAL (SMC-PRIVATE) LIMITED" at Askari Bank. Never pay into a personal account; we can\'t act on payments made anywhere else.' },
      { q: 'Do you deliver stone to my site?', a: 'Yes. We help arrange transport from the seller\'s factory to your address. Delivery charges depend on distance and quantity and are confirmed with your quotation. You pay the balance against dispatch proof, and once the stone is dispatched it travels at your risk; see the [buyer guarantee](/guarantee).' },
      { q: 'Do you deliver outside Islamabad and Rawalpindi?', a: 'Yes, all over Pakistan. Send a message with your city and quantity, and we confirm delivery and its cost before you pay.' },
      { q: 'Are the prices on StoneMarket final?', a: 'Listed prices are supply-only seller rates. Stone rates move with stock and season, so every price is reconfirmed with the seller before you pay anything.' },
      { q: 'Can I see the stone before buying?', a: 'Every listing has a real video of the slabs, which you can watch to check shade, veining and finish. You can also ask for more videos or photos of the exact lot before confirming.' },
      { q: 'Why does natural stone look different from the photos?', a: 'Natural stone varies slab to slab and block to block; shade and veining differences are normal, not a defect. Ask for your order to be cut from a single block if an even look matters.' },
      { q: 'Can I buy a small quantity, like one room or a staircase?', a: "Yes. Send a message with your area or the number of steps, and we'll confirm the rate and minimum quantity with the seller." },
      { q: 'Do you supply bulk orders for builders and commercial projects?', a: 'Yes. StoneMarket supplies homes, high-rises, commercial projects and farmhouses. Send your bill of quantities or total area in a message for a project quotation.' },
      { q: 'Can I get a quotation on company letterhead?', a: 'Yes. For projects and businesses, StoneMarket issues formal quotations on company letterhead with the official bank details.' },
      { q: 'How fast will I get a reply to my inquiry?', a: `We aim to confirm the rate and availability with the seller the same day. You can also message us on ${WA}.` },
      { q: 'Can I order on WhatsApp?', a: `Yes. Tap the WhatsApp button on any listing or message ${WA} with the stone name and your area, and we'll confirm price and availability.` },
      { q: 'What is the StoneMarket buyer guarantee?', a: 'The [buyer guarantee](/guarantee) means you order through StoneMarket, not directly from the seller: we confirm the rate, take your advance into the company account, check the stone against what you were shown, and send dispatch proof before you pay the balance. Our responsibility ends once it is loaded and dispatched; transit insurance can be arranged at your cost.' },
      { q: 'Is StoneMarket a registered company?', a: 'Yes. StoneMarket is operated by StoneMarket Digital (SMC-Private) Limited, registered with the SECP and FBR in Pakistan.' },
      { q: 'Can I list my marble shop or factory on StoneMarket?', a: 'Yes, and listing is free for sellers. Sign up at [seller.stonemarket.pk](https://seller.stonemarket.pk); every seller is verified and every listing is reviewed before it goes live.' },
      { q: 'What can I find on StoneMarket besides marble?', a: 'Granite, onyx, travertine, sandstone and Chakwal stone, [stone furniture and decor](/furniture), [export blocks](/blocks), [stone machinery](/machinery), and [stone services](/services) such as fixing and polishing.' },
    ],
  },
  {
    id: 'prices',
    title: 'Prices, rates, sizes and the calculator',
    items: [
      { home: true, markupOn: 'rate-list', q: 'What is the marble price in Pakistan today?', a: "Marble is sold per square foot, and the rate depends on the stone, grade, size and finish. See this month's [marble price in Pakistan](/rate-list#marble-price) for every stone on StoneMarket's rate list, updated from live listings." },
      { home: true, markupOn: 'rate-list', q: 'What is the granite price in Pakistan per square foot?', a: "Local granites usually cost less than imported ones, and polished slabs more than tiles. See this month's [granite price in Pakistan](/rate-list#granite-price) by stone and city on the StoneMarket rate list." },
      { q: 'Why do marble prices vary so much between shops?', a: 'Grade, cut and thickness. Select or supreme slabs from one block cost more than B-grade tiles; large slabs and counter pieces cost more per square foot; and order size and finish change the rate too.' },
      { q: 'Is marble sold per square foot or per running foot?', a: 'Flooring and wall marble is priced per square foot. Steps and window sills are often quoted per running foot, and blocks per ton. Each StoneMarket listing shows its unit.' },
      { markupOn: 'rate-list', q: 'Which is the cheapest marble in Pakistan?', a: 'Local marbles such as Sunny Grey, Badal and Ziarat Grey are usually among the most affordable. Compare live rates on the [rate list](/rate-list), sorted by price.' },
      { q: 'Which marble is the most expensive?', a: 'Imported marbles and select grades of white marble, such as supreme slabs, are usually the most expensive. Large single-block slabs also cost more per square foot.' },
      { q: 'Is imported marble better than Pakistani marble?', a: 'Not always. Imported marble offers distinctive veining, but good Pakistani marbles are hard-wearing, easier to match later and usually cheaper. Choose by look, use and budget.' },
      { q: 'Do prices include fixing and polishing?', a: "No. StoneMarket prices are supply-only rates from the seller's factory. Fixing, polishing and delivery are quoted separately, and fixers can be booked through [StoneMarket Services](/services)." },
      { q: 'Do marble prices change every month?', a: "Rates move with stock, fuel and transport costs and demand. StoneMarket's [rate list](/rate-list) is updated monthly from live listings, and every quote is reconfirmed with the seller." },
      { q: 'How much marble do I need for one room?', a: "Multiply the room's length by its width in feet, then add about 10% for cutting and breakage. StoneMarket's [calculator](/calculator) does this for you, room by room." },
      { q: 'How much marble do I need for a 5 marla or 10 marla house?', a: "It depends on the covered area and how many floors you're doing. Use StoneMarket's [calculator](/calculator): enter your plot size in marla and number of floors to get square feet and cost." },
      { q: 'How do I calculate the cost of marble for my house?', a: 'Total area in square feet × the rate per square foot, plus about 10% wastage, plus fixing and delivery. The StoneMarket [calculator](/calculator) works it out with live rates.' },
      { q: 'How much extra marble should I buy for wastage?', a: 'Usually 5–10% for plain flooring and up to 15% for patterns, borders or many cuts. Buy it from the same lot so the shade matches.' },
      { q: 'What sizes do marble tiles come in?', a: 'Common sizes are 12×12, 12×24 and 24×24 inches, plus larger slabs for stairs, counters and sills. Each listing shows its available sizes.' },
      { q: 'What thickness of marble is best for flooring?', a: 'Around 18–20 mm is standard for floors and stairs. Thicker slabs are used for counters and heavy-traffic commercial areas.' },
      { q: 'What is the difference between a marble slab and a marble tile?', a: 'A slab is a large cut piece, used for counters, steps or seamless floors; tiles are smaller standard sizes, easier and cheaper to fix. Slabs usually cost more per square foot.' },
      { q: 'How many square feet are in one marla?', a: 'One marla is commonly taken as 225 square feet in Punjab and Islamabad, while some areas use 272.25. The StoneMarket [calculator](/calculator) uses 225 square feet per marla.' },
      { q: 'What does "negotiable" mean on a listing price?', a: "It means the seller may adjust the rate for quantity or a full lot. Send a message and we'll negotiate and confirm the final rate with the seller for you." },
      { q: 'Can I get a discount on large orders?', a: 'Usually yes. Large or full-lot orders often get a better rate per square foot. Include your total area in your message.' },
      { q: 'Are there extra charges like cutting, edging or loading?', a: 'Cutting to size, edge profiles (such as a rounded gola edge on steps), loading and transport can be extra. These are listed in your quotation before you pay.' },
    ],
  },
  {
    id: 'marble-types',
    title: 'Marble types in Pakistan',
    items: [
      { home: true, q: 'What are the main types of marble in Pakistan?', a: 'Popular local marbles include Ziarat White, Sunny White, Sunny Grey, Silky Black, Badal, Tavera, Verona and Star Zebra, alongside imported stones. StoneMarket has a page for each with seller rates and videos.' },
      { home: true, q: 'Which marble is best for flooring in Pakistan?', a: 'For homes, Ziarat White, Sunny White and Sunny Grey are the most popular floor marbles: hard-wearing, available in volume and easy to match later. Choose a grade by how even you want the colour.' },
      { q: 'Where does Ziarat White marble come from?', a: "From the Ziarat marble mountain (Ziarat Ghar) in Mohmand district, Khyber Pakhtunkhwa. It's often said to come from Ziarat in Balochistan because of the shared name, but the quarries are in Mohmand." },
      { q: 'What is the difference between Ziarat White and Sunny White marble?', a: 'Both are local white marbles from Khyber Pakhtunkhwa: Ziarat White from Mohmand, Sunny White from Buner. Both are white with grey lines; compare the shade and veining on video and the live rates on each page.' },
      { q: 'What is Ziarat Supreme marble?', a: 'Supreme is typically the whitest, most even selection of Ziarat White. B grade usually carries more veins, and White-Grey has broad grey areas on a white base.' },
      { q: 'Is Ziarat Grey the same as Ziarat White?', a: 'No. Ziarat Grey is sold as a separate, darker stone. Ziarat White-Grey, a white base with grey areas, is a grade of Ziarat White.' },
      { q: 'Where does Sunny White marble come from?', a: 'From the Buner marble belt in Khyber Pakhtunkhwa, around Bampokha. Sunny White Supreme is usually the whitest selection; standard lots carry more grey lines.' },
      { q: 'What is Sunny Grey marble?', a: "Sunny Grey is a light-to-mid grey Pakistani marble with fine lines, also quarried in the Buner belt. It's one of the most searched and best-value floor marbles." },
      { q: 'Is Sunny Grey marble good for floors?', a: "Yes. It's widely used for floors and stairs; its grey tone hides dust and wear better than pure white marble." },
      { q: 'What is Silky Black marble?', a: 'Silky Black is a dark Pakistani marble used for borders, stairs, counters and feature walls. Polished, it gives a deep, even black finish.' },
      { q: 'What is Badal marble?', a: "Badal is a grey-and-white Pakistani marble with cloudy patterns (badal means cloud). It's a popular, budget-friendly choice for floors and stairs." },
      { q: 'What is Star Zebra marble?', a: 'Star Zebra is a striped Pakistani marble with bold light and dark bands, often used for feature walls, borders and stairs.' },
      { q: 'Which white marble is best in Pakistan?', a: 'Ziarat White and Sunny White are the most popular. For the most even white, choose a supreme grade; for a lower price, a standard grade with more lines.' },
      { q: 'Is Indian Green marble imported?', a: "Yes, Indian Green is an imported marble, dark green with lighter veins. It's popular for counters, vanity tops and accent walls." },
      { q: 'What is Tavera marble?', a: 'Tavera is a beige-to-cream Pakistani floor marble, one of the most searched marbles in Pakistan and a common choice for a warm look.' },
      { q: 'What is Verona marble?', a: 'Verona is a warm-toned marble popular for floors and stairs in Pakistan. Compare lots on video, because shade varies between blocks.' },
      { q: 'Which marble colour is best for a house?', a: 'White and light grey make rooms look larger and brighter; beige and cream feel warmer; black and green work best as borders, stairs or feature walls.' },
      { q: 'What is the difference between local and imported marble?', a: 'Local marble is quarried in Pakistan, mostly in Khyber Pakhtunkhwa and Balochistan; imported marble comes from abroad and usually costs more. StoneMarket marks each listing as local or imported.' },
      { q: 'What is "artificial marble" or engineered stone?', a: "It's a factory-made stone of crushed stone and resin, uniform in colour. Natural marble has unique veining; engineered stone is more uniform and often more stain-resistant." },
      { q: 'How can I check if marble is real?', a: 'Real marble feels cool, has irregular veining that runs through the stone, and can be scratched by a steel blade. Watching the slab video and buying from a verified seller is the safest check.' },
    ],
  },
  {
    id: 'other-stone',
    title: 'Granite, onyx, travertine, Chakwal stone and other lines',
    items: [
      { home: true, q: 'What is the difference between marble and granite?', a: 'Granite is much harder (about 6–7 on the Mohs scale against 3–4 for marble) and resists scratches, heat and acidic stains better. Marble has softer veining and is cheaper for large floors.' },
      { home: true, q: 'Is granite or marble better for a kitchen counter?', a: 'Granite is the better choice for kitchen counters: it handles heat, cutting and lemon or vinegar spills far better than marble. Marble is better suited to floors, walls and bathroom vanities.' },
      { q: 'Which granite is best for kitchen counters in Pakistan?', a: 'Dark polished granites such as Black Galaxy, Jade Black and Tropical are popular because they hide stains. Choose a slab large enough to avoid joints over your counter length.' },
      { q: 'What is Black Galaxy granite?', a: 'Black Galaxy is an imported black granite with gold and silver flecks, popular for kitchen counters and stairs.' },
      { q: 'Is Pakistani granite good quality?', a: 'Yes. Local granites, such as those from Chitral and other northern areas, are hard and durable, and usually cost less than imported granite. Check the finish and evenness on the slab video.' },
      { q: 'What is granite used for besides kitchens?', a: 'Stairs, outdoor steps, building fronts, washroom vanities, window sills and heavy-traffic commercial floors.' },
      { q: 'Is granite good for stairs?', a: "Yes. It's very hard-wearing, which suits high-traffic stairs. Ask for a flamed or brushed finish on outdoor steps for grip." },
      { q: 'What is onyx and where is it from?', a: "Onyx is a translucent, banded stone. Pakistan is known for its onyx, much of it from Balochistan, and it's used for decor, feature walls, vanity tops and handicrafts." },
      { q: 'Is onyx good for flooring?', a: "Onyx is softer and more delicate than marble, so it's better for feature walls, backlit panels, tabletops and decor than for busy floors." },
      { q: 'What is travertine?', a: 'Travertine is a natural stone with small holes and a warm beige tone, used for floors, wall cladding and outdoor areas. The holes are often filled for indoor floors.' },
      { q: 'What is Chakwal stone?', a: 'Chakwal stone is a natural sandstone from Chakwal in Punjab, popular for building fronts, boundary walls and outdoor cladding in golden, cream and grey shades.' },
      { q: 'What is the Chakwal stone price per square foot?', a: "Chakwal stone is priced per square foot, depending on shade, finish (split, chiselled or sawn) and thickness. See this month's rates on the StoneMarket [rate list](/rate-list)." },
      { q: 'Which stone is best for a house front elevation?', a: 'Chakwal stone and other sandstones are the most popular for front elevations; granite and travertine are also used. Choose a weather-resistant finish such as split or sandblasted.' },
      { q: 'Do you sell marble furniture and decor?', a: "Yes. StoneMarket's [Furniture & Decor](/furniture) section has marble tables, basins, fountains and other carved pieces from Pakistani makers." },
      { q: 'Do you sell stone blocks for export?', a: 'Yes. The [Blocks](/blocks) section lists Pakistani quarry blocks for export and imported blocks for local factories, with country of origin shown.' },
      { q: 'Can I buy marble cutting or polishing machinery on StoneMarket?', a: 'Yes. The [Machinery](/machinery) section lists new and used stone cutting, polishing and processing machines from local and foreign suppliers.' },
      { q: 'Can I hire a marble fixer or polisher through StoneMarket?', a: 'Yes. [StoneMarket Services](/services) lists stone fixers, polishers and fabricators with their work portfolio. Booking goes through StoneMarket, like a stone order.' },
      { q: 'What is the difference between natural stone and porcelain tiles?', a: 'Natural stone is quarried and each piece is unique; porcelain is a factory-made ceramic that is uniform and low-maintenance. Natural stone usually adds more value and can be re-polished.' },
      { q: 'Is quartz the same as granite?', a: 'No. Quartz counters are engineered from crushed quartz and resin; granite is a natural stone. Both suit kitchens, but granite handles heat better.' },
      { q: 'Which stone is best for a washroom?', a: "Marble is popular for washroom walls and vanities, and granite for counters. Choose a honed or matt finish on the floor so it isn't slippery when wet." },
    ],
  },
  {
    id: 'care',
    title: 'Choosing, installing and caring for stone',
    items: [
      { home: true, q: 'Which stone is best for stairs in Pakistan?', a: 'Marble (Sunny White, Ziarat White, Badal) is the most common for indoor stairs; granite is better for outdoor or very busy steps. Ask for a rounded (gola) edge and an anti-slip strip on outdoor stairs.' },
      { q: 'Which marble is best for a staircase design?', a: 'A light marble for the treads with a darker border, such as Silky Black or Indian Green, is a classic Pakistani staircase design. Use one lot for all treads so the shade matches.' },
      { q: 'Is white marble hard to keep clean?', a: 'White marble shows stains more than grey or beige. Sealing after fixing and wiping spills quickly keeps it looking new; grey marbles hide dust better.' },
      { q: 'Does marble scratch easily?', a: 'Marble is softer than granite, so grit and heavy furniture can scratch a polished floor. Use doormats and felt pads; deep polishing every few years removes wear.' },
      { q: 'How do I clean marble floors?', a: 'Sweep or dust-mop daily, then mop with warm water and a pH-neutral stone cleaner. Avoid vinegar, lemon, bleach and acidic or abrasive cleaners, which dull the polish.' },
      { q: 'How do I remove stains from marble?', a: 'Blot spills at once. For set-in stains, use a poultice made for stone or call a polisher; acidic marks (etching) need re-polishing rather than cleaning.' },
      { q: 'Does marble need sealing?', a: "Yes. Seal marble after fixing and reseal every one to two years in kitchens and bathrooms. Sealing slows stains but doesn't stop acid etching." },
      { q: 'How often should marble floors be polished?', a: 'Homes usually need a deep polish every two to four years; busy commercial floors more often. Regular cleaning with the right products stretches the gap.' },
      { q: 'Can old marble floors be restored?', a: 'Yes. Grinding, honing and re-polishing remove scratches and dullness and bring back the shine, often for much less than replacing the floor.' },
      { q: 'What finish should I choose: polished, honed or brushed?', a: 'Polished is shiny and shows the colour best; honed is matt and less slippery; brushed or sandblasted gives grip outdoors. Choose by room and safety.' },
      { q: 'Is marble slippery?', a: 'Polished marble can be slippery when wet. Use honed or brushed finishes in bathrooms, entrances and outdoor areas.' },
      { q: 'Can marble be used outdoors?', a: 'Some marbles weather well outdoors, but granite and sandstone such as Chakwal stone usually last longer in sun and rain. Use a textured finish for grip.' },
      { q: 'How long does marble flooring last?', a: 'Properly fixed and maintained, natural marble flooring lasts for decades and can be re-polished many times.' },
      { q: 'How is marble fixed on a floor?', a: 'Tiles or slabs are laid on a level mortar bed, joints are filled, and the floor is ground and polished after setting. Good levelling at fixing time matters most.' },
      { q: 'How long does marble fixing take?', a: 'A typical room takes a few days to fix, then about a week to set before grinding and polishing. Your fixer will confirm a schedule for your area.' },
      { q: 'Should I choose marble or tiles for my house?', a: 'Marble is natural, unique and can be re-polished for decades; tiles are uniform, cheaper and lower maintenance. Many homes use marble for floors and stairs and tiles for bathrooms.' },
      { q: 'Can I mix two marbles in one floor design?', a: 'Yes. Borders, inlays and contrasting stair nosings are common, such as white marble with a black or green border. Plan the design before ordering so quantities are right.' },
      { q: 'Which marble is best for a kitchen floor?', a: 'A grey or beige marble with a honed finish hides spills and stays less slippery. Seal it well and wipe acidic spills quickly.' },
      { q: 'Is marble a good investment for resale value?', a: 'Natural stone floors and stairs are seen as a premium finish in Pakistan and can make a house more attractive to buyers, especially in good condition.' },
      { q: 'What should I check before buying marble?', a: 'Check the shade and veining across several slabs, ask whether the order comes from a single block, confirm thickness and finish, and get the rate reconfirmed in writing. StoneMarket does these checks with the seller for you.' },
    ],
  },
];

export const ALL_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.items);
export const HOME_FAQS: Faq[] = ALL_FAQS.filter((f) => f.home);
/** FAQPage markup per page — every question is marked up on exactly one page. */
export const HOME_FAQ_MARKUP: Faq[] = HOME_FAQS.filter((f) => !f.markupOn);
export const FAQ_PAGE_MARKUP: Faq[] = ALL_FAQS.filter((f) => !f.home && !f.markupOn);

/** The /rate-list FAQ questions (answers carry live numbers, built on that page). */
export const RATE_LIST_QUESTIONS = [
  'What is the marble price in Pakistan today?',
  'What is the granite price in Pakistan per square foot?',
  'Which is the cheapest marble in Pakistan?',
  'What is the price of white marble in Pakistan?',
  'What is the price of black granite in Pakistan?',
  'Is granite more expensive than marble?',
  'Do these prices include fixing and delivery?',
  'How often are these rates updated?',
] as const;

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** "[rate list](/rate-list)" → "rate list" — for FAQPage JSON-LD. */
export const faqPlainText = (a: string): string => a.replace(LINK, '$1');

/** Split an answer into text and link parts for rendering. */
export type FaqPart = { text: string; href?: string };
export const faqParts = (a: string): FaqPart[] => {
  const parts: FaqPart[] = [];
  let last = 0;
  for (const m of a.matchAll(LINK)) {
    if (m.index! > last) parts.push({ text: a.slice(last, m.index) });
    parts.push({ text: m[1], href: m[2] });
    last = m.index! + m[0].length;
  }
  if (last < a.length) parts.push({ text: a.slice(last) });
  return parts;
};

/** FAQPage JSON-LD for a list of FAQs (plain-text answers, same wording as the page). */
export const faqPageJsonLd = (faqs: Faq[]) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: faqPlainText(f.a) },
  })),
});
