/* eslint-disable */
// @generated — synced from the web repo (pakages/catalog-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Category catalogue (Chunk 6a) — ONE taxonomy for every vertical, PURE.
 * Tested in catalog-schema.test.ts:
 *   npx ts-node -T -P prisma/tsconfig.json pakages/catalog-schema/catalog-schema.test.ts
 *
 * A node never stores listings: it describes HOW a listing of its vertical
 * belongs to it (`match`), over the fields the vertical already has —
 *   stone      categories (StoneCategory) · productTypes (ProductType) · materialKind
 *              (derived from the category, never stored); every given field must hold
 *   furniture  categories (FurnitureCategory)
 *   blocks     stoneTypes (BLOCK_STONE_TYPES)
 *   machinery  categories OR machineTypes (either hits), AND condition when given
 *   services   serviceType AND (any of) subs — subs are FixerProfile.specialities
 *   supplies   categories (SupplyCategory — pakages/supplies-schema)
 * An empty match = every listing of the vertical. Within a vertical a child
 * matches a subset of its parent (tested on samples).
 *
 * Adding a category: add a node here (key + slug unique, parent existing, own
 * wording); if no listing field can express it, extend that vertical's schema
 * ADDITIVELY first (new enum value / type), then point the match at it.
 * Competitor slugs that it covers go in coverage.ts.
 */

import {
  ENGINEERED_STONE_CATEGORIES,
  NATURAL_STONE_CATEGORIES,
  materialKindOf,
  productTypeOf,
  type MaterialKind,
  type ProductType,
  type StoneCategory,
} from "../listing-schema";
import { type FurnitureCategory } from "../furniture-schema";
import { type MachineryCategory, type MachineryCondition } from "../machinery-schema";
import { type BlockStoneType } from "../blocks-schema";
import { type ServiceType } from "../fixers-schema";
import { type SupplyCategory } from "../supplies-schema";

export const CATALOG_VERTICALS = ["stone", "furniture", "blocks", "machinery", "services", "supplies"] as const;
export type CatalogVertical = (typeof CATALOG_VERTICALS)[number];

export interface StoneMatch { categories?: readonly StoneCategory[]; productTypes?: readonly ProductType[]; materialKind?: MaterialKind }
export interface FurnitureMatch { categories?: readonly FurnitureCategory[] }
export interface BlocksMatch { stoneTypes?: readonly BlockStoneType[] }
export interface MachineryMatch { categories?: readonly MachineryCategory[]; machineTypes?: readonly string[]; condition?: MachineryCondition }
export interface ServicesMatch { serviceType?: ServiceType; subs?: readonly string[] }
export interface SuppliesMatch { categories?: readonly SupplyCategory[] }

interface NodeBase {
  key: string;
  /** URL segment chunk 7 builds on — unique across the whole tree. */
  slug: string;
  label: string;
  /** Chip / menu text when the label is long. */
  shortLabel?: string;
  parent?: string;
  /** Key of the top-level node this one sits under (itself for a top group). */
  group: string;
  /** Static availability (every vertical exists now). Flags are applied by availableNodes(). */
  available: boolean;
  /** One line, our own copy. */
  description: string;
  /** Search synonyms (incl. common Roman-Urdu words where natural). */
  keywords: readonly string[];
}
export type CatalogNode = NodeBase &
  (
    | { vertical: "stone"; match: StoneMatch }
    | { vertical: "furniture"; match: FurnitureMatch }
    | { vertical: "blocks"; match: BlocksMatch }
    | { vertical: "machinery"; match: MachineryMatch }
    | { vertical: "services"; match: ServicesMatch }
    | { vertical: "supplies"; match: SuppliesMatch }
  );

/* ───────────── authoring helpers (group + available are filled in below) ───────────── */

type Extra = { shortLabel?: string; keywords?: readonly string[] };
type Draft = Omit<NodeBase, "group" | "available" | "keywords"> & { keywords?: readonly string[] } & (
  | { vertical: "stone"; match: StoneMatch }
  | { vertical: "furniture"; match: FurnitureMatch }
  | { vertical: "blocks"; match: BlocksMatch }
  | { vertical: "machinery"; match: MachineryMatch }
  | { vertical: "services"; match: ServicesMatch }
  | { vertical: "supplies"; match: SuppliesMatch }
);

const stone = (key: string, slug: string, label: string, parent: string | undefined, match: StoneMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "stone", match, description, ...x });
const furniture = (key: string, slug: string, label: string, parent: string | undefined, match: FurnitureMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "furniture", match, description, ...x });
const blocks = (key: string, slug: string, label: string, parent: string | undefined, match: BlocksMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "blocks", match, description, ...x });
const machinery = (key: string, slug: string, label: string, parent: string | undefined, match: MachineryMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "machinery", match, description, ...x });
const services = (key: string, slug: string, label: string, parent: string | undefined, match: ServicesMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "services", match, description, ...x });
const supplies = (key: string, slug: string, label: string, parent: string | undefined, match: SuppliesMatch, description: string, x: Extra = {}): Draft =>
  ({ key, slug, label, parent, vertical: "supplies", match, description, ...x });

/* ───────────── the tree (order = display order) ───────────── */

const DRAFTS: readonly Draft[] = [
  // ── Natural stone (by material) ──
  stone("natural_stone", "natural-stone", "Natural stone", undefined, { materialKind: "natural" },
    "Quarried stone by material — marble, granite, onyx and more, from Pakistani yards and importers.",
    { keywords: ["natural stone", "pathar", "quarried stone"] }),
  stone("marble", "marble", "Marble", "natural_stone", { categories: ["marble"] },
    "Local and imported marble — slabs, tiles and cut-to-size.", { keywords: ["marble", "sang e marmar", "ziarat", "botticino"] }),
  stone("granite", "granite", "Granite", "natural_stone", { categories: ["granite"] },
    "Hard-wearing granite for kitchens, stairs and floors.", { keywords: ["granite", "black galaxy", "kitchen granite"] }),
  stone("onyx", "onyx", "Onyx", "natural_stone", { categories: ["onyx"] },
    "Translucent onyx for feature walls, tables and backlit panels.", { keywords: ["onyx", "green onyx", "sang e sulemani"] }),
  stone("travertine", "travertine", "Travertine", "natural_stone", { categories: ["travertine"] },
    "Warm, porous travertine for floors, facades and pools.", { keywords: ["travertine"] }),
  stone("limestone", "limestone", "Limestone", "natural_stone", { categories: ["limestone"] },
    "Soft-toned limestone for cladding and paving.", { keywords: ["limestone", "chuna pathar"] }),
  stone("sandstone", "sandstone", "Sandstone", "natural_stone", { categories: ["sandstone"] },
    "Sandstone for exteriors, boundary walls and landscaping.", { keywords: ["sandstone", "red sandstone", "khewra"] }),
  stone("slate", "slate", "Slate", "natural_stone", { categories: ["slate"] },
    "Split-face slate for walls, roofs and outdoor floors.", { keywords: ["slate", "slate tiles"] }),
  stone("quartzite", "quartzite", "Quartzite", "natural_stone", { categories: ["quartzite"] },
    "Natural quartzite — marble looks with granite hardness.", { keywords: ["quartzite"] }),
  stone("soapstone", "soapstone", "Soapstone", "natural_stone", { categories: ["soapstone"] },
    "Soft soapstone for carving, sinks and heat-proof tops.", { keywords: ["soapstone", "steatite"] }),
  stone("basalt", "basalt", "Basalt", "natural_stone", { categories: ["basalt"] },
    "Dense dark basalt for paving and exteriors.", { keywords: ["basalt", "black basalt"] }),
  stone("gemstone", "semi-precious-stone", "Semi-precious & gemstone", "natural_stone", { categories: ["gemstone"] },
    "Agate, lapis, tiger eye and other semi-precious slabs and pieces.",
    { shortLabel: "Semi-precious", keywords: ["semi precious", "gemstone", "lapis", "agate", "precious stone", "jewellery stone"] }),

  // ── Engineered & artificial stone ──
  stone("engineered_stone", "engineered-stone", "Engineered & artificial stone", undefined, { materialKind: "engineered" },
    "Made surfaces — quartz, sintered stone, terrazzo, porcelain slabs and cast stone.",
    { shortLabel: "Engineered stone", keywords: ["engineered stone", "artificial stone", "man made stone"] }),
  stone("quartz", "quartz", "Quartz surfaces", "engineered_stone", { categories: ["quartz"] },
    "Engineered quartz slabs for kitchens and vanities.", { shortLabel: "Quartz", keywords: ["quartz", "quartz countertop", "engineered quartz"] }),
  stone("sintered_stone", "sintered-stone", "Sintered stone", "engineered_stone", { categories: ["sintered_stone"] },
    "Large-format sintered slabs — heat and scratch resistant.", { keywords: ["sintered stone", "ultra compact"] }),
  stone("terrazzo", "terrazzo", "Terrazzo", "engineered_stone", { categories: ["terrazzo"] },
    "Terrazzo tiles and slabs, cast with marble chips.", { keywords: ["terrazzo", "chips flooring"] }),
  stone("porcelain_ceramic", "porcelain-ceramic", "Porcelain & ceramic slabs", "engineered_stone", { categories: ["porcelain", "ceramic"] },
    "Porcelain slabs and ceramic tiles in stone looks.", { shortLabel: "Porcelain", keywords: ["porcelain", "ceramic", "tiles"] }),
  stone("artificial_stone", "artificial-stone", "Cast & cultured stone", "engineered_stone", { categories: ["artificial_stone"] },
    "Cast stone, cultured veneer, nano glass and resin-bound stone.",
    { shortLabel: "Artificial stone", keywords: ["artificial stone", "cultured stone", "cast stone", "nano glass", "micro marble", "solid surface"] }),

  // ── Stone products (by what it is) ──
  stone("stone_products", "stone-products", "Stone products", undefined, {},
    "Finished stone by use — tiles, countertops, stairs, cladding, paving and more.", { keywords: ["stone products"] }),
  stone("tiles_slabs", "tiles-and-slabs", "Tiles & slabs", "stone_products", { productTypes: ["slab", "tile"] },
    "Slabs and cut tiles for floors and walls.", { keywords: ["tiles", "slabs", "floor tiles", "farsh"] }),
  stone("countertops", "countertops-vanities", "Countertops & vanities", "stone_products", { productTypes: ["kitchen_top", "vanity"] },
    "Kitchen tops, vanities and counters, cut to size.", { shortLabel: "Countertops", keywords: ["kitchen top", "countertop", "vanity", "counter"] }),
  stone("stairs", "stairs-steps", "Stairs & steps", "stone_products", { productTypes: ["stairs"] },
    "Treads, risers and landings, edge-finished.", { shortLabel: "Stairs", keywords: ["stairs", "seedhi", "steps", "treads"] }),
  stone("cladding", "wall-cladding", "Wall cladding & veneer", "stone_products", { productTypes: ["cladding"] },
    "Cladding tiles, split-face panels and thin veneer.", { shortLabel: "Cladding", keywords: ["cladding", "wall stone", "veneer", "elevation"] }),
  stone("skirting", "skirting-mouldings", "Skirting, mouldings & borders", "stone_products", { productTypes: ["skirting"] },
    "Skirting, borders and moulded profiles by the running foot.", { shortLabel: "Skirting", keywords: ["skirting", "moulding", "border", "patti"] }),
  stone("columns", "columns-balustrades", "Columns, balustrades & ornaments", "stone_products", { productTypes: ["column_balustrade"] },
    "Pillars, railings, gate posts and building ornaments.", { shortLabel: "Columns", keywords: ["column", "pillar", "balustrade", "railing", "jangla"] }),
  stone("mosaic", "mosaic-medallions", "Mosaic, inlay & medallions", "stone_products", { productTypes: ["mosaic"] },
    "Mosaic sheets, inlay work and floor medallions.", { shortLabel: "Mosaic", keywords: ["mosaic", "inlay", "medallion", "pachikari"] }),
  stone("landscaping", "landscaping-paving", "Landscaping & paving", "stone_products", { productTypes: ["paver", "kerb", "coping", "pebbles"] },
    "Outdoor stone — pavers, kerbs, coping and pebbles.", { shortLabel: "Landscaping", keywords: ["landscaping", "garden stone", "outdoor", "paving"] }),
  stone("pavers", "pavers-cobbles", "Pavers, cobbles & flagstone", "landscaping", { productTypes: ["paver"] },
    "Paving stones, cobbles, cubes and flagstone walkways.", { shortLabel: "Pavers", keywords: ["pavers", "cobble", "cubestone", "flagstone", "tuff tile"] }),
  stone("kerbs", "kerbstones", "Kerbstones", "landscaping", { productTypes: ["kerb"] },
    "Road and garden kerbs by the running foot or piece.", { keywords: ["kerb", "curb", "kerbstone"] }),
  stone("coping", "coping-pier-caps", "Coping & pier caps", "landscaping", { productTypes: ["coping"] },
    "Wall coping, pool edging and pillar caps.", { shortLabel: "Coping", keywords: ["coping", "pool coping", "pier cap", "wall cap"] }),
  stone("roof_tiles", "roof-tiles", "Roof tiles", "stone_products", { productTypes: ["roof_tile"] },
    "Slate and stone roof tiles.", { keywords: ["roof tiles", "slate roof"] }),
  stone("fireplaces", "fireplaces", "Fireplaces & mantels", "stone_products", { productTypes: ["fireplace"] },
    "Carved and plain fireplace surrounds and mantels.", { shortLabel: "Fireplaces", keywords: ["fireplace", "mantel", "aatishdaan"] }),
  stone("memorials", "headstones-memorials", "Headstones & memorials", "stone_products", { productTypes: ["monument"] },
    "Headstones, grave covers, plaques and memorials, made to order.",
    { shortLabel: "Memorials", keywords: ["headstone", "gravestone", "qabar", "kutba", "memorial", "tombstone"] }),
  stone("chips", "chips-powder-pebbles", "Chips, powder & pebbles", "stone_products", { productTypes: ["chips", "powder", "pebbles"] },
    "Marble chips, stone powder and pebbles by the bag or ton.",
    { shortLabel: "Chips & powder", keywords: ["chips", "bajri", "powder", "pebbles", "terrazzo chips"] }),
  stone("custom_pieces", "custom-pieces", "Custom & finished pieces", "stone_products", { productTypes: ["finished_piece"] },
    "Other cut-to-order stone pieces.", { shortLabel: "Custom pieces", keywords: ["custom", "cut to size"] }),

  // ── Furniture & decor ──
  furniture("furniture_decor", "furniture-decor", "Furniture & decor", undefined, {},
    "Ready-made stone pieces — tables, basins, fountains, decor and gifts.", { keywords: ["stone furniture", "decor"] }),
  furniture("tables", "stone-tables-furniture", "Tables & furniture", "furniture_decor", { categories: ["dining_table", "centre_table", "side_table", "console", "bench"] },
    "Dining, centre, side and console tables, benches and table tops.", { shortLabel: "Tables", keywords: ["table", "table top", "dining table", "centre table", "bench"] }),
  furniture("sinks_bath", "sinks-basins-bath", "Sinks, basins & bathtubs", "furniture_decor", { categories: ["sink_basin", "vanity_top", "bathtub_shower"] },
    "Carved basins, vanity tops with basin, bathtubs and shower trays.", { shortLabel: "Sinks & basins", keywords: ["sink", "basin", "wash basin", "bathtub", "shower tray"] }),
  furniture("bath_kitchen", "bath-kitchen-accessories", "Bath & kitchen accessories", "furniture_decor", { categories: ["bath_accessory", "kitchen_accessory"] },
    "Soap dishes, trays, mortar and pestle, boards and more.", { shortLabel: "Accessories", keywords: ["soap dish", "kunda", "mortar pestle", "chopping board"] }),
  furniture("garden", "fountains-planters-garden", "Fountains, planters & garden", "furniture_decor", { categories: ["fountain", "planter", "garden_ornament"] },
    "Fountains, bird baths, planters, lanterns and garden ornaments.", { shortLabel: "Garden", keywords: ["fountain", "planter", "gamla", "bird bath", "garden"] }),
  furniture("sculpture", "sculptures-wall-art", "Sculptures & wall art", "furniture_decor", { categories: ["sculpture", "wall_art_mosaic"] },
    "Sculptures, busts, reliefs and mosaic wall art.", { shortLabel: "Sculptures", keywords: ["sculpture", "statue", "relief", "wall art", "bust"] }),
  furniture("home_decor", "home-decor", "Home decor", "furniture_decor", { categories: ["vase", "lamp", "coaster_tray", "mandir_prayer", "other"] },
    "Vases, lamps, coasters, trays and decor pieces.", { keywords: ["vase", "lamp", "coaster", "decor"] }),
  furniture("gifts", "handicrafts-gifts", "Handicrafts & gifts", "furniture_decor", { categories: ["gift"] },
    "Handmade stone gifts, keepsakes and jewellery boxes.", { shortLabel: "Gifts", keywords: ["gift", "handicraft", "souvenir", "jewellery"] }),

  // ── Blocks ──
  blocks("blocks", "blocks", "Blocks", undefined, {},
    "Rough quarry blocks by the tonne or m³ — Pakistani and imported.", { keywords: ["blocks", "rough block", "quarry block"] }),
  blocks("marble_blocks", "marble-blocks", "Marble blocks", "blocks", { stoneTypes: ["marble"] }, "Marble blocks from Pakistani and foreign quarries.", { keywords: ["marble block"] }),
  blocks("granite_blocks", "granite-blocks", "Granite blocks", "blocks", { stoneTypes: ["granite"] }, "Granite blocks for gang-saw and bridge cutting.", { keywords: ["granite block"] }),
  blocks("onyx_blocks", "onyx-blocks", "Onyx blocks", "blocks", { stoneTypes: ["onyx"] }, "Onyx blocks and boulders.", { keywords: ["onyx block"] }),
  blocks("travertine_blocks", "travertine-blocks", "Travertine blocks", "blocks", { stoneTypes: ["travertine"] }, "Travertine blocks by the tonne.", { keywords: ["travertine block"] }),
  blocks("limestone_blocks", "limestone-blocks", "Limestone blocks", "blocks", { stoneTypes: ["limestone"] }, "Limestone blocks for cutting and cladding.", { keywords: ["limestone block"] }),
  blocks("sandstone_blocks", "sandstone-blocks", "Sandstone blocks", "blocks", { stoneTypes: ["sandstone"] }, "Sandstone blocks for building and carving.", { keywords: ["sandstone block"] }),
  blocks("quartzite_blocks", "quartzite-blocks", "Quartzite blocks", "blocks", { stoneTypes: ["quartzite"] }, "Quartzite blocks.", { keywords: ["quartzite block"] }),

  // ── Machinery ──
  machinery("machinery", "machinery", "Machinery", undefined, {},
    "Quarry, factory and hand-held stone machines — new and used.", { keywords: ["machinery", "machine", "stone machine"] }),
  machinery("quarry_machines", "quarry-machines", "Quarry machines", "machinery", { categories: ["quarry"], machineTypes: ["wire_saw"] },
    "Wire saws, drill rigs, chain saws, splitters and quarry plant.", { shortLabel: "Quarry", keywords: ["quarry", "wire saw", "drill", "khaan", "rock splitter", "hydro bag"] }),
  machinery("cutting_machines", "cutting-machines", "Cutting machines", "machinery", { categories: ["cutting"] },
    "Block cutters, bridge saws, tile lines and CNC.", { shortLabel: "Cutting", keywords: ["cutting machine", "cutter", "saw"] }),
  machinery("block_cutting", "block-cutting-machines", "Block cutting", "cutting_machines", { machineTypes: ["block_cutter", "gang_saw"] },
    "Multi-blade block cutters and gang saws.", { keywords: ["block cutter", "gang saw"] }),
  machinery("slab_cutting", "slab-cutting-machines", "Slab cutting", "cutting_machines", { machineTypes: ["bridge_saw", "edge_cutter"] },
    "Bridge saws and edge / trimming cutters.", { keywords: ["bridge saw", "slab cutter", "edge cutter"] }),
  machinery("tile_cutting", "tile-cutting-machines", "Tile cutting", "cutting_machines", { machineTypes: ["tile_cutter"] },
    "Tile cutting lines and tile saws.", { keywords: ["tile cutter", "tile line"] }),
  machinery("cnc_profiling", "cnc-profiling-machines", "CNC & profiling", "cutting_machines", { machineTypes: ["cnc_router", "profiling"] },
    "CNC routers, waterjets and profiling machines.", { keywords: ["cnc", "router", "waterjet", "profiling"] }),
  machinery("polishing_machines", "polishing-machines", "Polishing & surface machines", "machinery", { categories: ["polishing"] },
    "Line polishers, calibrators, edge polishers and surface finishing.", { shortLabel: "Polishing", keywords: ["polishing machine", "polisher", "calibrating"] }),
  machinery("surface_processing", "surface-processing", "Surface processing", "polishing_machines", { machineTypes: ["line_polisher", "calibrating", "edge_polisher", "surface_treatment"] },
    "Polishing lines, calibrating, flaming and bush-hammering.", { keywords: ["line polisher", "flaming", "bush hammer", "brushing"] }),
  machinery("floor_machines", "floor-care-machines", "Floor & maintenance machines", "polishing_machines", { machineTypes: ["floor_grinder", "floor_cleaner"] },
    "Floor grinders, polishers and scrubbers for on-site care.", { shortLabel: "Floor machines", keywords: ["floor grinder", "floor polisher", "scrubber", "ragai machine"] }),
  machinery("hand_held", "hand-held-machines", "Hand-held machines", "machinery", { categories: ["hand_held"], machineTypes: ["hand_polisher"] },
    "Hand cutters, routers, grinders, carving tools and core drills.", { shortLabel: "Hand-held", keywords: ["hand cutter", "grinder", "router", "carving machine", "core drill"] }),
  machinery("production_lines", "production-lines", "Production lines & plant", "machinery", { categories: ["plant"] },
    "Artificial-stone lines, mixers, presses, crushers and scanners.", { shortLabel: "Plant", keywords: ["production line", "plant", "factory"] }),
  machinery("artificial_lines", "artificial-stone-lines", "Artificial-stone & resin lines", "production_lines", { machineTypes: ["resin_line", "mixer", "press", "material_storage", "auto_feeder"] },
    "Resin lines, mixers, vacuum presses, silos and feeders.", { keywords: ["resin line", "mixer", "press", "quartz plant"] }),
  machinery("crushers", "crushers", "Crushers", "production_lines", { machineTypes: ["crusher"] },
    "Jaw crushers and lump breakers for chips and aggregate.", { keywords: ["crusher", "jaw crusher", "bajri machine"] }),
  machinery("lifting", "lifting-handling", "Lifting & handling", "machinery", { categories: ["handling"] },
    "Gantry and derrick cranes, vacuum lifters, forklifts, clamps and slings.", { shortLabel: "Lifting", keywords: ["crane", "lifter", "forklift", "clamp", "derrick"] }),
  machinery("compressors", "compressors-generators", "Compressors & generators", "machinery", { machineTypes: ["compressor_generator"] },
    "Air compressors and generator sets for quarry and site.", { shortLabel: "Compressors", keywords: ["compressor", "generator"] }),
  machinery("machine_parts", "machine-parts", "Machine spare parts", "machinery", { categories: ["parts"] },
    "Motors, spindles, bearings, control boards and other spare parts for your machines.", { shortLabel: "Parts", keywords: ["spare parts", "parts", "motor", "spindle", "bearing"] }),
  machinery("used_machines", "used-machines", "Used machines", "machinery", { condition: "used" },
    "Pre-owned machines, filmed running.", { shortLabel: "Used", keywords: ["used machine", "second hand", "purani machine"] }),

  // ── Tools & abrasives (Supplies) — consumables live here; machinery "parts" = machine spares only ──
  supplies("tools_abrasives", "tools-abrasives", "Tools & abrasives", undefined,
    { categories: ["blades_discs", "segments", "wire_saw", "router_bits", "abrasives_pads", "drill_bits", "hand_tools", "sandblasting"] },
    "Blades, segments, wire, polishing pads, router bits and hand tools.", { shortLabel: "Tools", keywords: ["tools", "abrasives", "consumables", "auzaar"] }),
  supplies("blades_discs", "saw-blades-discs", "Saw blades & cutting discs", "tools_abrasives", { categories: ["blades_discs"] },
    "Diamond blades and cutting discs for every saw.", { shortLabel: "Blades", keywords: ["blade", "cutting disc", "diamond blade"] }),
  supplies("segments", "diamond-segments", "Diamond segments", "tools_abrasives", { categories: ["segments"] },
    "Diamond segments for block cutters, gang saws and blades.", { shortLabel: "Segments", keywords: ["segment", "diamond segment"] }),
  supplies("wire_saw", "wire-saw-beads", "Wire saw rope & beads", "tools_abrasives", { categories: ["wire_saw"] },
    "Diamond wire rope, beads and connectors for quarry and profiling saws.", { shortLabel: "Wire & beads", keywords: ["diamond wire", "wire saw", "beads", "rope"] }),
  supplies("router_bits", "router-bits-profiling", "Router & profiling bits", "tools_abrasives", { categories: ["router_bits"] },
    "Profile wheels and router bits for edges.", { shortLabel: "Router bits", keywords: ["router bit", "profile wheel"] }),
  supplies("abrasives_pads", "polishing-abrasives", "Polishing pads & abrasives", "tools_abrasives", { categories: ["abrasives_pads"] },
    "Pads, bricks, brushes and grinding abrasives.", { shortLabel: "Abrasives", keywords: ["polishing pad", "abrasive", "brush", "fickert", "ragai"] }),
  supplies("drill_bits", "drill-bits", "Drill bits & core bits", "tools_abrasives", { categories: ["drill_bits"] },
    "Core bits and drilling tools for stone.", { shortLabel: "Drill bits", keywords: ["drill bit", "core bit"] }),
  supplies("hand_tools", "carving-hand-tools", "Carving & hand tools", "tools_abrasives", { categories: ["hand_tools"] },
    "Chisels, bush hammers, carving and splitting tools.", { shortLabel: "Hand tools", keywords: ["chisel", "bush hammer", "carving tools", "chheni"] }),
  supplies("sandblasting", "sandblasting", "Sandblasting media", "tools_abrasives", { categories: ["sandblasting"] },
    "Garnet and other sandblasting media, nozzles and kits.", { keywords: ["sandblasting", "garnet"] }),

  // ── Adhesives & chemicals (Supplies) ──
  supplies("adhesives_chemicals", "adhesives-chemicals", "Adhesives & chemicals", undefined,
    { categories: ["adhesives_epoxy", "sealers_coatings", "cleaners", "colour_enhancers", "resin_backing"] },
    "Glues, epoxy, sealers, cleaners, enhancers and resin.", { shortLabel: "Chemicals", keywords: ["chemicals", "glue", "masala"] }),
  supplies("adhesives_epoxy", "adhesives-epoxy", "Adhesives & epoxy", "adhesives_chemicals", { categories: ["adhesives_epoxy"] },
    "Stone glue, epoxy, mastic and tile adhesive.", { shortLabel: "Adhesives", keywords: ["glue", "epoxy", "mastic", "tile adhesive"] }),
  supplies("sealers_coatings", "sealers-coatings", "Sealers & anti-slip", "adhesives_chemicals", { categories: ["sealers_coatings"] },
    "Impregnating sealers and anti-slip treatments.", { shortLabel: "Sealers", keywords: ["sealer", "anti slip", "coating"] }),
  supplies("cleaners", "stone-cleaners", "Cleaners & polishes", "adhesives_chemicals", { categories: ["cleaners"] },
    "Cleaners, stain removers and polishing powders.", { shortLabel: "Cleaners", keywords: ["cleaner", "stain remover", "polish powder"] }),
  supplies("colour_enhancers", "colour-enhancers", "Colour enhancers & impregnators", "adhesives_chemicals", { categories: ["colour_enhancers"] },
    "Enhancers and impregnators that deepen the stone colour.", { shortLabel: "Enhancers", keywords: ["colour enhancer", "wet look", "impregnator"] }),
  supplies("resin_backing", "resin-backing-chemicals", "Resin & mesh-backing chemicals", "adhesives_chemicals", { categories: ["resin_backing"] },
    "Slab resin, mesh-backing glue and filling chemicals for factories.", { shortLabel: "Resin", keywords: ["resin", "slab resin", "backing glue", "filler"] }),

  // ── Installation & accessories (Supplies) ──
  supplies("installation_accessories", "installation-accessories", "Installation & accessories", undefined,
    { categories: ["anchors_fixings", "mesh_backing", "safety_gear", "racks_displays", "packing"] },
    "Anchors, mesh, safety gear, racks and packing.", { shortLabel: "Accessories", keywords: ["accessories", "installation"] }),
  supplies("anchors", "anchors-fixings", "Anchors & fixings", "installation_accessories", { categories: ["anchors_fixings"] },
    "Cladding anchors, brackets and dry-fix systems.", { shortLabel: "Anchors", keywords: ["anchor", "bracket", "dry cladding", "fixing"] }),
  supplies("mesh", "mesh-backing", "Fibreglass mesh", "installation_accessories", { categories: ["mesh_backing"] },
    "Fibreglass mesh for slab backing and reinforcement.", { shortLabel: "Mesh", keywords: ["fiberglass mesh", "jaali", "backing"] }),
  supplies("safety", "safety-equipment", "Safety equipment", "installation_accessories", { categories: ["safety_gear"] },
    "Masks, gloves, goggles and dust control.", { shortLabel: "Safety", keywords: ["safety", "mask", "gloves", "goggles"] }),
  supplies("racks_displays", "racks-displays", "Racks & displays", "installation_accessories", { categories: ["racks_displays"] },
    "Slab racks, A-frames and showroom displays.", { shortLabel: "Racks", keywords: ["rack", "a frame", "display stand"] }),
  supplies("packing", "packing", "Packing material", "installation_accessories", { categories: ["packing"] },
    "Crates, straps and protective packing for stone.", { keywords: ["packing", "crate", "wooden crate", "strapping"] }),

  // ── Services ──
  services("services", "services", "Services", undefined, {},
    "Fixing, polishing, cutting, transport and design — booked through StoneMarket.", { keywords: ["services", "mistri", "kaarigar"] }),
  services("fixing", "fixing-installation", "Fixing & installation", "services", { serviceType: "fixing_installation" },
    "Teams that lay, fix and finish stone on site.", { shortLabel: "Fixing", keywords: ["mistri", "fixing", "installation", "lagwana"] }),
  services("polishing_service", "polishing-restoration", "Polishing & restoration", "services", { serviceType: "polishing_restoration" },
    "Floor polishing, crystallisation and repair.", { shortLabel: "Polishing", keywords: ["polish", "ragai", "crystallisation"] }),
  services("repair", "repair-maintenance", "Repair & maintenance", "polishing_service", { serviceType: "polishing_restoration", subs: ["repair_maintenance", "stain_scratch_repair", "deep_cleaning", "resealing"] },
    "Stain, crack and chip repair, cleaning and re-sealing.", { shortLabel: "Repair", keywords: ["repair", "maintenance", "crack", "stain"] }),
  services("cutting_service", "cutting-fabrication", "Cutting & fabrication", "services", { serviceType: "cutting_fabrication" },
    "Slab cutting, edges, CNC, carving and countertops.", { shortLabel: "Cutting", keywords: ["cutting", "edge", "fabrication", "engraving"] }),
  services("transport", "transport-crane", "Transport & crane", "services", { serviceType: "transport_crane" },
    "Slab transport, crane loading and site delivery.", { shortLabel: "Transport", keywords: ["transport", "crane", "delivery", "loading"] }),
  services("freight", "freight-logistics", "Freight & export logistics", "transport", { serviceType: "transport_crane", subs: ["freight_forwarding", "container_loading"] },
    "Freight forwarding, container loading and export paperwork.", { shortLabel: "Freight", keywords: ["freight", "forwarder", "container", "export", "shipping"] }),
  services("design", "design-consultation", "Design & consultation", "services", { serviceType: "design_consultation" },
    "Material selection, layouts, site surveys and inspection.", { shortLabel: "Design", keywords: ["design", "consultant", "layout"] }),
  services("project_design", "project-design", "Project design", "design", { serviceType: "design_consultation", subs: ["project_design", "layout_pattern"] },
    "Drawings, patterns and stone schedules for a project.", { keywords: ["project design", "drawing", "pattern"] }),
  services("inspection", "inspection-quality", "Inspection & quality checks", "design", { serviceType: "design_consultation", subs: ["inspection_qc", "site_survey"] },
    "Pre-shipment and on-site checks of stone quality.", { shortLabel: "Inspection", keywords: ["inspection", "quality check", "qc"] }),
  services("other_services", "other-services", "Other services", "services", { serviceType: "other" },
    "Memorial work, exhibition stands and anything else stone-related.", { shortLabel: "Other", keywords: ["other services"] }),
  services("memorial_work", "graves-memorial-work", "Graves & memorial work", "other_services", { serviceType: "other", subs: ["memorial_graveyard"] },
    "Grave stonework, headstone fixing and memorial installation.", { shortLabel: "Memorial work", keywords: ["qabar", "grave", "memorial", "headstone fixing"] }),
  services("exhibition", "exhibition-stands", "Exhibition stands & displays", "other_services", { serviceType: "other", subs: ["exhibition_stands"] },
    "Stone exhibition stands, showroom and display builds.", { shortLabel: "Exhibitions", keywords: ["exhibition", "stand", "display", "showroom"] }),
];

const DRAFT_BY_KEY = new Map(DRAFTS.map((d) => [d.key, d]));
const topOf = (key: string): string => {
  let k = key;
  for (let i = 0; i < 20; i++) {
    const p = DRAFT_BY_KEY.get(k)?.parent;
    if (!p) return k;
    k = p;
  }
  return k;
};

/** The flat catalogue, in display order. */
export const CATALOG: readonly CatalogNode[] = DRAFTS.map(
  (d) =>
    ({
      ...d,
      keywords: d.keywords ?? [],
      group: topOf(d.key),
      available: true,
    }) as CatalogNode
);

const BY_KEY = new Map(CATALOG.map((n) => [n.key, n]));
const BY_SLUG = new Map(CATALOG.map((n) => [n.slug, n]));

export const nodeByKey = (key: string): CatalogNode | null => BY_KEY.get(key) ?? null;
export const nodeBySlug = (slug: string): CatalogNode | null => BY_SLUG.get(slug) ?? null;
export const topGroups = (): CatalogNode[] => CATALOG.filter((n) => !n.parent);
export const childrenOf = (key: string): CatalogNode[] => CATALOG.filter((n) => n.parent === key);
/** Root → node, inclusive. */
export const breadcrumb = (key: string): CatalogNode[] => {
  const out: CatalogNode[] = [];
  let n = BY_KEY.get(key);
  while (n && out.length < 20) {
    out.unshift(n);
    n = n.parent ? BY_KEY.get(n.parent) : undefined;
  }
  return out;
};
export const nodesForVertical = (v: CatalogVertical): CatalogNode[] => CATALOG.filter((n) => n.vertical === v);

/* ───────────── flags / availability ───────────── */

/** Feature flags as booleans (stone is always on). */
export interface CatalogFlags {
  machinery: boolean;
  blocks: boolean;
  furniture: boolean;
  services: boolean;
  supplies: boolean;
}
export const verticalOn = (v: CatalogVertical, flags: CatalogFlags): boolean => (v === "stone" ? true : flags[v]);
/** Every node with `available` resolved: static availability ∧ the vertical's flag. */
export const availableNodes = (flags: CatalogFlags): CatalogNode[] =>
  CATALOG.map((n) => ({ ...n, available: n.available && verticalOn(n.vertical, flags) }) as CatalogNode);

export type CatalogTreeNode = CatalogNode & { children: CatalogTreeNode[]; count?: number };
/** Nested tree; pass flags to resolve availability and counts to attach live counts. */
export const catalogTree = (flags?: CatalogFlags, counts?: Record<string, number>): CatalogTreeNode[] => {
  const nodes = flags ? availableNodes(flags) : [...CATALOG];
  const build = (parent: string | undefined): CatalogTreeNode[] =>
    nodes
      .filter((n) => n.parent === parent)
      .map((n) => ({ ...n, ...(counts ? { count: counts[n.key] ?? 0 } : {}), children: build(n.key) }) as CatalogTreeNode);
  return build(undefined);
};

/* ───────────── matching (pure — buyer pages / search / counts) ───────────── */

export interface StoneListingLike { stoneCategory?: string | null; productType?: string | null; form?: string | null }
export interface FurnitureListingLike { category?: string | null }
export interface BlockListingLike { stoneType?: string | null }
export interface MachineryListingLike { category?: string | null; machineType?: string | null; condition?: string | null }
export interface ServiceProfileLike { serviceType?: string | null; specialities?: readonly string[] | null }
export interface SupplyListingLike { category?: string | null }
export type ListingLike = StoneListingLike & FurnitureListingLike & BlockListingLike & MachineryListingLike & ServiceProfileLike & SupplyListingLike;

const inList = (list: readonly string[] | undefined, v: string | null | undefined): boolean => !list || (v != null && list.includes(v));

export const nodeMatches = (node: CatalogNode, l: ListingLike): boolean => {
  switch (node.vertical) {
    case "stone": {
      const m = node.match;
      if (m.materialKind && materialKindOf(l.stoneCategory) !== m.materialKind) return false;
      if (!inList(m.categories, l.stoneCategory)) return false;
      if (m.productTypes && !m.productTypes.includes(productTypeOf(l))) return false;
      return true;
    }
    case "furniture":
      return inList(node.match.categories, l.category);
    case "supplies":
      return inList(node.match.categories, l.category);
    case "blocks":
      return inList(node.match.stoneTypes, l.stoneType);
    case "machinery": {
      const m = node.match;
      if (m.condition && l.condition !== m.condition) return false;
      if (!m.categories && !m.machineTypes) return true;
      return (!!m.categories && inList(m.categories, l.category)) || (!!m.machineTypes && inList(m.machineTypes, l.machineType));
    }
    case "services": {
      const m = node.match;
      if (m.serviceType && l.serviceType !== m.serviceType) return false;
      if (m.subs && !(l.specialities ?? []).some((s) => m.subs!.includes(s))) return false;
      return true;
    }
  }
};

/** The node keys (display order) a listing of `vertical` belongs to. */
export const matchListing = (vertical: CatalogVertical, listing: ListingLike): string[] =>
  CATALOG.filter((n) => n.vertical === vertical && nodeMatches(n, listing)).map((n) => n.key);

/** Live counts per node from grouped rows ({…fields, count}) of ONE vertical. */
export const nodeCounts = (vertical: CatalogVertical, rows: readonly (ListingLike & { count: number })[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const n of CATALOG) if (n.vertical === vertical) out[n.key] = 0;
  for (const r of rows) for (const k of matchListing(vertical, r)) out[k] += r.count;
  return out;
};

/* ───────────── seller onboarding chips ───────────── */

/** Catalogue nodes shown as chips under each product line in onboarding. */
export const LINE_CATEGORY_NODES = {
  STONE: ["marble", "granite", "onyx", "travertine", "engineered_stone", "tiles_slabs", "countertops", "stairs", "landscaping", "memorials", "chips", "furniture_decor"],
  MACHINERY: ["quarry_machines", "cutting_machines", "polishing_machines", "hand_held", "production_lines", "lifting", "machine_parts", "used_machines"],
  BLOCKS: ["marble_blocks", "granite_blocks", "onyx_blocks", "travertine_blocks", "limestone_blocks", "sandstone_blocks"],
  SERVICES: ["fixing", "polishing_service", "cutting_service", "transport", "design", "other_services"],
  SUPPLIES: ["blades_discs", "segments", "wire_saw", "abrasives_pads", "adhesives_epoxy", "sealers_coatings", "cleaners", "anchors", "safety", "packing"],
} as const;
export const lineCategoryLabels = (line: keyof typeof LINE_CATEGORY_NODES): string[] =>
  LINE_CATEGORY_NODES[line].map((k) => {
    const n = BY_KEY.get(k);
    return n ? n.shortLabel ?? n.label : k;
  });

/** Re-exported so buyer pages can label a stone node's material without a second import. */
export { NATURAL_STONE_CATEGORIES, ENGINEERED_STONE_CATEGORIES };
