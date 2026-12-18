# Locator analysis: Commodity Contract Management (list + Create dialog)

Page: `#/11/XT1102801` (Commercial > Commodity Contract Management), Create dialog open.
Counts below were checked against the live page (1 = unique match).

## Findings that drive the strategy

| Finding | Consequence |
|---|---|
| No `data-testid` anywhere on the page | `getByTestId` unavailable. Ask devs for `data-testid` on dialog fields if you want a stable top tier. |
| Dropdowns expose `role=combobox` with `aria-label` = field label (Class, Pricing, Counterparty, ...) | Rank 1: `getByRole('combobox', { name, exact: true })` |
| Text inputs (Contract No., CP Ref. 1/2, Place, Remarks, Instructions, Internal Remarks, ...) have no accessible name; `getByLabel` returned 0 | Rank 3 does not work; use label-anchored wrapper (see below) |
| Trader combobox's accessible name is its current value ("ABC"), not "Trader" | Label wrapper fallback; `getByRole(... name:'Trader')` returns 0 |
| Dropdown options render in a body-level overlay (`listbox` / `option`), not inside the dialog | Scope option lookup to `page.getByRole('listbox').last()` |
| Two "Close" buttons in the dialog (header and footer) | Disambiguate by container, not by index where possible |
| Product table renders 2 rows per product (editable row + "Target Type ..." detail row); editable cells have no names | Locate by row type + column header text, not fixed indexes |

## Label wrapper (used wherever Role/Label cannot name the control)

```ts
dialog.getByText('Remarks', { exact: true })
      .locator('xpath=ancestor::*[.//input or .//textarea or .//*[@role="combobox"]][1]')
      .getByRole('textbox');
```
Anchors on visible label text, then takes the nearest ancestor holding a control. No generated IDs, no Angular or PrimeNG classes. Verified unique for Contract No., Contract Date, Remarks, Internal Remarks, Place, Trader.

## Create dialog (scope: `page.getByRole('dialog', { name: 'Commodity Contract Management - Create' })`)

| Element | Rank 1 (preferred) | Fallback |
|---|---|---|
| Purchase / Sales | `getByRole('radio', { name: 'Purchase' })` | none needed |
| Mandatory Only toggle | `getByRole('switch', { name: 'Mandatory Only' })` | none needed |
| Dropdowns (Class, Pricing, Billing/Shipping Location, Counterparty, Shipper, Exchange, Fixation By/Terms, Invoice Currency, Price Currency / UOM, Season, Payment Terms, Tax Structure, INCO Terms, Port of Loading/Discharge, Final Destination, Weight Terms, Country of Origin, Arbitration) | `getByRole('combobox', { name: '<Label>', exact: true })` | label wrapper `.getByRole('combobox')` |
| Trader | label wrapper `.getByRole('combobox')` | none |
| Contract Date | label wrapper `.getByRole('combobox')` | none |
| Contract No., CP Ref. 1/2, Payment Terms Description, Place, POL/POD Description, Terms and Conditions, Remarks, Instructions, Internal Remarks | label wrapper `.getByRole('textbox')` | none |
| Dropdown option | `page.getByRole('listbox').last().getByRole('option', { name, exact: true })` | none |
| Add Product | `getByRole('button', { name: 'Add Product' })` | none |
| Add Agent / Broker, Add Documents, Add Supplementary Terms | `getByRole('button', { name: '<text>' })` | none |
| Save | `getByRole('button', { name: 'Save', exact: true })` | none |
| Save Draft | `getByRole('button', { name: 'Save Draft' })` (aria-label and title present) | `getByTitle('Save Draft')` |
| Footer Close | Save button's container, then `getByRole('button', { name: 'Close' })` | `.last()` of the two Close buttons |
| Header Close | `getByRole('button', { name: 'Close', exact: true }).first()` | none |
| Rules (count badge) | `getByRole('button', { name: /Rules$/ })` | none |
| Auto-save | `getByRole('switch', { name: 'Auto-save' })` | none |

## Product table (inside the dialog)

| Element | Locator |
|---|---|
| Table | `dialog.getByRole('table').filter({ has: getByRole('columnheader', { name: /^Product/ }) })` |
| Editable rows | `table.getByRole('row').filter({ hasNot: getByText('Target Type') }).filter({ has: getByRole('combobox') })` |
| Detail rows | `table.getByRole('row').filter({ hasText: 'Target Type' })` |
| Cell by column | column index from `columnheader` inner texts (strip trailing `*`), then `row.getByRole('cell').nth(idx)`; inside: `combobox` (Product, Packing, UOM) or `spinbutton` (Units, Qty., No. of Lots, Price) |
| Detail field (Target Type, Target Date Range, Trade Month, Position Month, Quality) | label wrapper scoped to the detail row; label regex `^Label\s*\*?$` because some labels carry a `*` |
| Row N pairing | Nth editable row pairs with Nth detail row |

## List page (page scope, not the dialog)

| Element | Rank 1 | Fallback |
|---|---|---|
| Search box | `getByRole('textbox', { name: 'Search Contract No.' })` | `getByPlaceholder('Search Contract No.')` (not checked) |
| Create | `getByRole('button', { name: 'Create', exact: true })` | none |
| Approve (n) | `getByRole('button', { name: /Approve \(\d+\)/ })` | none |
| Action | `getByRole('button', { name: 'Action' })` | none |
| Toggle Columns / Filter / Export | `getByTitle(...)` returned 0 here; the name comes from a wrapper element. Use `getByRole('button')` inside a scoped container, or ask devs for `aria-label` on these icon-only buttons | CSS on the wrapper |
| Grid | `getByRole('table').filter({ has: getByRole('columnheader', { name: 'Contract No.' }) })` | none |
| Row by contract no. | `getByRole('row').filter({ has: getByRole('button', { name: /PO-1230\s*$/ }) })` (button name has a leading icon glyph) | none |
| Open contract | the same button inside that row | none |
| Cell by column (Type, Pricing, Class, Counterparty, Status) | column index from header text, then `getByRole('cell').nth(idx)` | none |
| Row checkbox | `row.getByRole('checkbox')` | none |
| Pager | `getByRole('button', { name: 'Next Page' })`, `'Previous Page'`, `getByRole('combobox', { name: 'Rows per page' })`, `getByText(/Showing \d+ to \d+ of \d+/)` | none |
| Header logo | `getByAltText('XBS - eXtended Business Solution')` | none |

## Not verified / watch-outs

- Interactions were not run end to end (nothing was typed or saved); only locator counts and one dropdown open/close.
- Dropdown overlay may include a filter box; if option text is long (e.g. "COFFEE PURCHASE CONTRACT - LOCAL FLAT PRICE [VENDO..."), use the full option text or a regex.
- Contract No. shows "AUTO" and is a textbox; leave it unless a manual number is needed.
- Your project's own conventions were not visible from this session, so naming, base class and data loader in `ContractCreatePage.ts` are assumptions.
