# GAMEIN — Bazark Retail Lab

An interactive, Persian/RTL retail decision prototype on a three-neighborhood island map. The existing sea, paper, green and brass visual identity (introduced in `b1cf746`) is preserved. This repository is a technical review prototype, not a production multiplayer backend or a final economic balance specification.

**Current inventory model:** physical stock is either in transit, in the store's warehouse, or on its sales floor. Layout allocations describe capacity, not goods. The earlier pooled warehouse/display stock model has been replaced.

## Run and verify

Requires Node.js 20+ for tests; the app itself has no package dependencies or build step.

```sh
python3 -m http.server 4173
# Open http://localhost:4173
npm test
```

GitHub Pages serves the root of `main`: https://javazali.github.io/gamein-retail-lab/. Module paths are relative and changed module URLs are versioned for browser cache invalidation. `?qa` uses a separate browser save key for manual QA.

## Inventory lifecycle and invariants

| Stage | Authoritative data | Capacity and behavior |
| --- | --- | --- |
| Ordered / in transit | A lot located at a transit shipment ID | Reserves the destination warehouse's per-SKU space immediately; unavailable for sale or internal movement. |
| Received | Same lot, destination asset ID, `retailZone: "warehouse"` | Arrival releases the transit reservation into warehouse stock exactly once. It does not create another copy or refresh expiry. |
| Displayed | Asset ID, `retailZone: "shop"` | Player transfers actual units from warehouse to display. Both offline and online consumer sales consume display stock only. |
| Returned to warehouse | Same asset ID, `retailZone: "warehouse"` | Reverse movement is allowed only if warehouse space remains after pending inbound reservations. |
| Consumed / expired | Lot quantity reduced or removed; movement/waste records | Only consumer sales or expiry remove goods from Retail. Transfers to another Retail/DC/business are prohibited. |

For every SKU in a store:

- Present stock = warehouse stock + display stock. Owned goods additionally include in-transit lots.
- Warehouse stock + incoming reservations must not exceed the warehouse allocation for that SKU.
- Display stock must not exceed the display allocation for that SKU.
- Moving goods internally changes neither owned quantity, cash, acquisition cost, acquisition round nor expiry. FEFO selects the earliest-expiring healthy source lots; partial movement splits a lot without rejuvenating it.
- Changing a plan or allocation does not move, generate or delete goods. A layout that strands actual stock or pending inbound reservations is rejected atomically.
- Empty display means no consumer sales, even if the warehouse is full. Player stock is not automatically replenished onto display at day opening. Rival stores use an explicit NPC restocking policy.

Example: reserve 8 milk units in the warehouse and 4 on display. The store can physically hold 12, but a new delivery requires free space within the **8 warehouse places**, not free display capacity. Move actual milk onto display to sell it. Both counts are shown separately in **Plan → Goods and inventory**, where the internal transfer form is available.

The initial sample contains actual opening stock split between warehouse and display. Newly purchased stores start without merchandise. The physical location model currently distinguishes the two zones per SKU; it does not track the identity of the individual fixture holding each lot.

## Implemented retail decisions

- Three connected island neighborhoods, five sites each, two finite suppliers per neighborhood. One player store starts with six SKUs and eight placed fixtures.
- Fixed 12 × 10 grid / 120 m². Warehouse: 3–5 rows; mandatory delivery dock: 1–2 rows (10–20%); remaining rows are sales floor. The red aisle and dock cannot hold fixtures. At least 55% of sales floor stays free. Reachable free edges are checked for every fixture.
- Ten geometric fixture variants in four families: low shelves, tall racks, chilled refrigerators and freezers. Rotation, pointer dragging with grab-offset preservation and destination feedback, click placement and coordinates are supported. Layout changes remain drafts until saved.
- Buying a fixture charges cash immediately. An unplaced fixture provides no capacity. Removing it from the plan keeps ownership and gives no refund. Equipment cannot be minted by editing a layout.
- Several compatible SKUs can share one fixture. Allocated quantity × unit volume must fit that fixture. Detergent and frozen meat use two volume units each; other sample SKUs use one. Food and detergent cannot share a fixture; yogurt needs a chiller; frozen meat and ice cream need a freezer. These are sample game rules, not commercial food-storage advice.
- Fixture/product artwork and colored fill show **reserved volume**, not physical stock counts. Exact quantities, free volume, warehouse/display stock and incoming reservations are shown in text. Hard-rule failures open a modal above the planner and keep entered values available for correction.
- Consumer sales remain subject to actual display stock, price, demand choice, shared offline/online service capacity, per-SKU display limits, cash for preparation and compatible delivery fleet availability.
- A one-row dock allows 8 online orders and 2 freight acceptances per day; two rows allow 16 and 4. Freight acceptance currently counts dispatch/booking day, not scheduled arrival-day unloading. Increasing dock area does not create vehicles or remove transport costs.
- Three editable suggested plans: balanced (free), warehouse-oriented (120 credits) and online-oriented (160). Knowledge is paid once per asset, with no optimality guarantee; plans must still fit existing equipment and stock.
- One extra warehouse tier only: 900 credits plus 6 operating credits/day. It doubles warehouse fixture volume, not land, display, dock or SKU allocations. Retail cannot use legacy unlimited capacity upgrades.
- Optional, free safety-stock reminders compare total healthy present stock against manual thresholds; inbound stock is shown separately. No automatic purchasing, penalties or hidden sales multiplier.
- Market research: public synthetic aggregate historical sales, revenue, average price, daily trend, online share, event logs and sample competitor counts. Regional demography costs 60 and estimated demand/unserved opportunity costs 90, once per pack/region. Filters cover six products, 7/28 days, region comparisons and sorting. Synthetic history is labeled and separate from actual game transactions; observed sales are not latent demand, and information purchases do not alter demand RNG.

## Architecture for engineering review

| File | Responsibility |
| --- | --- |
| `config.js`, `config.sample.json` | Validated economic and scenario parameters / sample configuration. |
| `retail-model.js` | Geometry, fixture catalog, temperature/family compatibility, layout capacities and synthetic research. Pure model functions. |
| `engine.js` | Authoritative state, lot ownership/location, procurement, reservations, arrivals, internal movement, FEFO consumption, expiry, wallet/ledger, day execution and validation. |
| `retail-ui.js` | Planner, allocations, inventory movement controls, research atlas and modal rule feedback. |
| `retail-visuals.js` | SVG equipment/product artwork and proportional reserved-volume visualization. |
| `app.js`, `world.js` | Application orchestration, persistence, map and asset panels. The map reflects the same sites/assets as the engine. |
| `style.css`, `retail.css` | Original visual identity and retail extensions. |
| `engine.test.js`, `retail-ui.test.js` | Model/accounting and targeted interaction/visual regression tests. |

All player mutations use `E.act(state, type, payload)`: clone, apply, validate, return the new state. Failures leave the caller's state unchanged. Internal movement uses:

```js
E.act(state, 'retail', {
  assetId: storeId,
  action: 'stockMove',
  product: 'milk',
  quantity: 2,
  toZone: 'shop' // or 'warehouse'
});
E.stock(state, storeId, 'milk', 'warehouse');
E.stock(state, storeId, 'milk', 'shop');
E.incomingStock(state, storeId, 'milk');
```

Lots retain product, owner, location, quantity, unit cost, acquisition round and expiry. `location` identifies an asset or a transit shipment; `retailZone` is required for physical Retail lots. `asset.retail` owns capacity allocations. Reservations are derived from actual live shipment lots, not duplicated counters. Ledger entries record payments; movements reconcile ownership changes; opening stock is equity rather than daily revenue. Procurement is not immediately expensed as COGS.

There is no TCP bridge, socket server, remote database or authoritative multiplayer service in this repository. The engine executes inside one browser. DC/Supplier networking and detailed multi-branch logistics are outside the current Retail design scope, even where legacy engine primitives remain.

## Persistence and migration

State/config schema remains version 2; the physical inventory model adds `inventoryVersion: 1`. Browser storage uses `gamein-retail-spatial-v2` (or its `-qa` variant); v1 game saves use a different key. Save export/import is JSON data only. Reset reconstructs the complete seed.

For legacy pooled-stock saves without `inventoryVersion`, import deterministically assigns existing units to available display allocations first and the remainder to warehouse. It preserves ownership, total quantity, cost and expiry; future reloads retain explicit zones. Transit lots stay in transit. The fully migrated state must pass all new capacity checks. A legacy save whose incoming orders alone exceed warehouse allocation cannot be accepted under the new invariant; it requires explicit recovery rather than silently deleting goods or increasing capacity. If startup cannot load a save, the original storage value is retained and automatic writes are blocked. The Save panel offers the original JSON for recovery; only an explicit reset or successful import replaces it. The temporary seed shown in this case is not the recovered game.

## Verification and limits

`npm test` currently runs 38 checks: geometry, access, overlap, temperature/family compatibility, finite supply, actual/incoming capacity, physical transfers, display-only sales, one-time arrivals, reversibility and conservation of internal movement, import migration, expiry, transport, optional alerts, fixed land, bounded expansion, one-time plan/data payments, deterministic six-day replay and cash/goods reconciliation. Targeted UI regressions cover modal failures retaining entered values, proportional volume and offset-aware dragging. The small UI harness is not a full end-to-end browser suite.

Manual review should use `?qa`: buy → verify transit reservation → advance day → verify warehouse receipt → move some units to display → sell → move remaining units back → export/reload. Also test cold/chemical violations, full destination zones, layout shrinkage around stock and repeat arrival processing.

This is a deterministic single-browser prototype with abstract days, vehicles and distances. Population, map context and pre-game history are synthetic; event logs alone do not establish causal demand effects. It validates constrained placement, not optimal packing or a general NP-hard solver. Land expansion, inter-branch transfers, bundles, production, complex contracts, production multiplayer architecture and final economic balance remain out of scope.
