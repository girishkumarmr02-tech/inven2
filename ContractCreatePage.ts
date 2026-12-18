import { Page, Locator, expect } from '@playwright/test';

/**
 * Page object for: Commercial > Commodity Contract Management
 *   - list page (grid, toolbar, pager)
 *   - "Commodity Contract Management - Create" dialog
 *
 * Locator priority used (all verified against the live dev page on 2026-12-18):
 *   getByRole > getByText > getByLabel > getByPlaceholder > getByAltText > getByTitle
 *   > getByTestId > CSS > XPath.
 * The app has no data-testid, and its text inputs have no <label for>, so getByLabel
 * does not work for them. A label-anchored wrapper (one scoped XPath hop) is used instead.
 *
 * NOTE: adapt names/base class to your existing TS-ERP page objects.
 */

// ---------- Types (map 1:1 to contract-create.json) ----------
export interface ProductLine {
  Product: string;
  Units: string;
  Packing: string;
  'Qty.': string;
  UOM: string;
  'No. of Lots'?: string;
  Price: string;
  detail?: Record<string, string>; // Target Type, Target Date Range, Trade Month, Position Month, Quality
}

export interface ContractCreateData {
  contractType: 'Purchase' | 'Sales';
  dropdowns: Record<string, string>;   // label -> option text
  textFields: Record<string, string>;  // label -> value
  products: ProductLine[];
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class ContractCreatePage {
  constructor(private readonly page: Page) {}

  // =====================================================================
  // Dialog scope
  // =====================================================================
  get dialog(): Locator {
    return this.page.getByRole('dialog', { name: 'Commodity Contract Management - Create' });
  }

  /** Label-anchored wrapper: nearest ancestor of the label text that holds a control. */
  private fieldWrapper(scope: Locator, label: string | RegExp): Locator {
    const labelLoc =
      typeof label === 'string' ? scope.getByText(label, { exact: true }) : scope.getByText(label);
    return labelLoc.locator(
      'xpath=ancestor::*[.//input or .//textarea or .//*[@role="combobox"]][1]'
    );
  }

  // =====================================================================
  // Basic details / delivery / remarks (dialog level)
  // =====================================================================
  contractTypeRadio(type: 'Purchase' | 'Sales'): Locator {
    return this.dialog.getByRole('radio', { name: type });
  }

  mandatoryOnlySwitch(): Locator {
    return this.dialog.getByRole('switch', { name: 'Mandatory Only' });
  }

  /** Dropdown trigger. Role+name first; label wrapper fallback (e.g. Trader's name is its value). */
  dropdown(label: string): Locator {
    return this.dialog
      .getByRole('combobox', { name: label, exact: true })
      .or(this.fieldWrapper(this.dialog, label).getByRole('combobox'));
  }

  /** Free-text input (Contract No., CP Ref. 1, Place, Remarks, ...). */
  textField(label: string): Locator {
    return this.fieldWrapper(this.dialog, label).getByRole('textbox');
  }

  async selectDropdown(label: string, optionText: string): Promise<void> {
    await this.dropdown(label).click();
    // PrimeNG overlay is rendered outside the dialog (body level), so scope to the open listbox.
    const listbox = this.page.getByRole('listbox').last();
    await listbox.getByRole('option', { name: optionText, exact: true }).click();
  }

  async fillText(label: string, value: string): Promise<void> {
    await this.textField(label).fill(value);
  }

  async selectContractType(type: 'Purchase' | 'Sales'): Promise<void> {
    await this.contractTypeRadio(type).check();
  }

  // =====================================================================
  // Product details (table inside dialog)
  // =====================================================================
  private productTable(): Locator {
    return this.dialog
      .getByRole('table')
      .filter({ has: this.page.getByRole('columnheader', { name: /^Product/ }) });
  }

  /** Main (editable) rows only - excludes the expanded "Target Type ..." detail rows. */
  private productRows(): Locator {
    return this.productTable()
      .getByRole('row')
      .filter({ hasNot: this.page.getByText('Target Type') })
      .filter({ has: this.page.getByRole('combobox') });
  }

  private productDetailRows(): Locator {
    return this.productTable().getByRole('row').filter({ hasText: 'Target Type' });
  }

  /** Column index is derived from the header text, never hard-coded. */
  private async columnIndex(header: string): Promise<number> {
    const headers = await this.productTable().getByRole('columnheader').allInnerTexts();
    const idx = headers.findIndex((h) => h.replace(/\s*\*\s*$/, '').trim() === header);
    if (idx < 0) throw new Error(`Product column not found: ${header}`);
    return idx;
  }

  async productCell(row: number, header: string): Promise<Locator> {
    const idx = await this.columnIndex(header);
    return this.productRows().nth(row).getByRole('cell').nth(idx);
  }

  async setProductDropdown(row: number, header: string, optionText: string): Promise<void> {
    const cell = await this.productCell(row, header);
    await cell.getByRole('combobox').click();
    await this.page
      .getByRole('listbox')
      .last()
      .getByRole('option', { name: optionText, exact: true })
      .click();
  }

  async setProductNumber(row: number, header: string, value: string): Promise<void> {
    const cell = await this.productCell(row, header);
    await cell.getByRole('spinbutton').fill(value);
  }

  /** Detail-row field (Target Type, Target Date Range, Trade Month, Position Month, Quality). */
  productDetailField(row: number, label: string): Locator {
    const re = new RegExp(`^${escapeRe(label)}\\s*\\*?$`);
    return this.fieldWrapper(this.productDetailRows().nth(row), re);
  }

  async setProductDetailDropdown(row: number, label: string, optionText: string): Promise<void> {
    await this.productDetailField(row, label).getByRole('combobox').click();
    await this.page
      .getByRole('listbox')
      .last()
      .getByRole('option', { name: optionText, exact: true })
      .click();
  }

  async setProductDetailText(row: number, label: string, value: string): Promise<void> {
    await this.productDetailField(row, label).getByRole('textbox').fill(value);
  }

  addProductButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Add Product' });
  }

  async fillProduct(row: number, p: ProductLine): Promise<void> {
    await this.setProductDropdown(row, 'Product', p.Product);
    await this.setProductNumber(row, 'Units', p.Units);
    await this.setProductDropdown(row, 'Packing', p.Packing);
    await this.setProductNumber(row, 'Qty.', p['Qty.']);
    await this.setProductDropdown(row, 'UOM', p.UOM);
    if (p['No. of Lots']) await this.setProductNumber(row, 'No. of Lots', p['No. of Lots']);
    await this.setProductNumber(row, 'Price', p.Price);

    for (const [label, value] of Object.entries(p.detail ?? {})) {
      if (label === 'Quality') await this.setProductDetailText(row, label, value);
      else await this.setProductDetailDropdown(row, label, value);
    }
  }

  // =====================================================================
  // Footer / chrome
  // =====================================================================
  saveButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Save', exact: true });
  }

  saveDraftButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Save Draft' }); // has aria-label + title
  }

  /** Footer Close = the Close button sitting in the same container as Save. */
  footerCloseButton(): Locator {
    return this.saveButton()
      .locator('xpath=ancestor::*[.//button[normalize-space()="Close"]][1]')
      .getByRole('button', { name: 'Close' });
  }

  headerCloseButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Close', exact: true }).first();
  }

  rulesButton(): Locator {
    return this.dialog.getByRole('button', { name: /Rules$/ });
  }

  autoSaveSwitch(): Locator {
    return this.dialog.getByRole('switch', { name: 'Auto-save' });
  }

  // =====================================================================
  // Composite flow (JSON driven)
  // =====================================================================
  async createContract(data: ContractCreateData): Promise<void> {
    await this.selectContractType(data.contractType);
    for (const [label, value] of Object.entries(data.dropdowns)) {
      await this.selectDropdown(label, value);
    }
    for (const [label, value] of Object.entries(data.textFields)) {
      await this.fillText(label, value);
    }
    for (let i = 0; i < data.products.length; i++) {
      if (i > 0) await this.addProductButton().click();
      await this.fillProduct(i, data.products[i]);
    }
  }

  async save(): Promise<void> {
    await this.saveButton().click();
  }
}

// =====================================================================
// List page (behind the dialog)
// =====================================================================
export class ContractListPage {
  constructor(private readonly page: Page) {}

  searchBox(): Locator {
    return this.page.getByRole('textbox', { name: 'Search Contract No.' });
  }

  createButton(): Locator {
    return this.page.getByRole('button', { name: 'Create', exact: true });
  }

  approveButton(): Locator {
    return this.page.getByRole('button', { name: /Approve \(\d+\)/ });
  }

  actionButton(): Locator {
    return this.page.getByRole('button', { name: 'Action' });
  }

  private grid(): Locator {
    return this.page
      .getByRole('table')
      .filter({ has: this.page.getByRole('columnheader', { name: 'Contract No.' }) });
  }

  /** Row by contract number. Button name carries a leading icon glyph, so anchor on the end. */
  contractRow(contractNo: string): Locator {
    return this.grid()
      .getByRole('row')
      .filter({
        has: this.page.getByRole('button', { name: new RegExp(`${escapeRe(contractNo)}\\s*$`) }),
      });
  }

  openContract(contractNo: string): Locator {
    return this.contractRow(contractNo).getByRole('button', {
      name: new RegExp(`${escapeRe(contractNo)}\\s*$`),
    });
  }

  async cellByHeader(contractNo: string, header: string): Promise<Locator> {
    const headers = await this.grid().getByRole('columnheader').allInnerTexts();
    const idx = headers.findIndex((h) => h.trim() === header);
    if (idx < 0) throw new Error(`Grid column not found: ${header}`);
    return this.contractRow(contractNo).getByRole('cell').nth(idx);
  }

  async expectStatus(contractNo: string, status: 'Pending' | 'Approved'): Promise<void> {
    await expect(await this.cellByHeader(contractNo, 'Status')).toHaveText(status);
  }

  rowCheckbox(contractNo: string): Locator {
    return this.contractRow(contractNo).getByRole('checkbox');
  }

  async search(contractNo: string): Promise<void> {
    await this.searchBox().fill(contractNo);
    await this.searchBox().press('Enter');
  }

  // Pager
  nextPage(): Locator {
    return this.page.getByRole('button', { name: 'Next Page' });
  }
  previousPage(): Locator {
    return this.page.getByRole('button', { name: 'Previous Page' });
  }
  rowsPerPage(): Locator {
    return this.page.getByRole('combobox', { name: 'Rows per page' });
  }
  pagerSummary(): Locator {
    return this.page.getByText(/Showing \d+ to \d+ of \d+/);
  }
}
