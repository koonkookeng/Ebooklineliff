// SSOT Phase 160 §10.1 — creator settlement & tax contracts.
// Run: npx tsx scripts/test-phase160-contracts.ts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  SettlementBreakdownSchema,
  calculate3PercentWithholding,
  calculateSettlementBreakdown,
  withholdingTaxRate,
} from '../packages/shared/src/index';
import { TaxCalculatorDomainService } from '../apps/backend/src/modules/tax/domain/services/tax-calculator.domain-service';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function main(): void {
  // 1. WHT rates: individual 3%, corporate 5%, exempt 0.
  {
    assert.equal(withholdingTaxRate('INDIVIDUAL'), 0.03);
    assert.equal(withholdingTaxRate('JURISTIC_PERSON'), 0.05);
    assert.equal(withholdingTaxRate('JURISTIC_PERSON', true), 0, 'exempt wins');
    assert.equal(TaxCalculatorDomainService.effectiveRate(false), 0.03);
    assert.equal(TaxCalculatorDomainService.effectiveRate(false, 'JURISTIC_PERSON'), 0.05);
    assert.equal(TaxCalculatorDomainService.effectiveRate(true, 'JURISTIC_PERSON'), 0);
    ok('WHT rates: 3% individual / 5% juristic / 0% exempt');
  }

  // 2. Settlement BDD vector from phase_160 §1.3.
  {
    const individual = calculateSettlementBreakdown({
      grossAmount: 3500,
      revenueShareRate: 0.8,
    });
    assert.deepEqual(individual, {
      grossAmount: 3500,
      platformFee: 700,
      creatorGross: 2800,
      withholdingTax: 84,
      whtRate: 'INDIVIDUAL_3',
      affiliateCommission: 0,
      netPayout: 2716,
    });
    assert.equal(SettlementBreakdownSchema.safeParse(individual).success, true);

    const corporate = calculateSettlementBreakdown({
      grossAmount: 3500,
      revenueShareRate: 0.8,
      payerType: 'JURISTIC_PERSON',
    });
    assert.equal(corporate.withholdingTax, 140, '5% of 2800');
    assert.equal(corporate.netPayout, 2660);
    assert.equal(corporate.whtRate, 'CORPORATE_5');

    const exempt = calculateSettlementBreakdown({
      grossAmount: 3500,
      revenueShareRate: 0.8,
      isTaxExempt: true,
    });
    assert.equal(exempt.withholdingTax, 0);
    assert.equal(exempt.netPayout, 2800);
    assert.equal(exempt.whtRate, 'EXEMPT_0');
    ok('settlement: 3500 @80% → fee 700 / WHT 84 / net 2716 (5% → 140/2660)');
  }

  // 3. Affiliate share is excluded from creator net, never negative.
  {
    const withAffiliate = calculateSettlementBreakdown({
      grossAmount: 3500,
      revenueShareRate: 0.8,
      affiliateCommission: 100,
    });
    assert.equal(withAffiliate.netPayout, 2616);
    assert.equal(withAffiliate.affiliateCommission, 100);
    assert.throws(
      () => calculateSettlementBreakdown({ grossAmount: 100, revenueShareRate: 0.5, affiliateCommission: 100 }),
      /exceeds creator net/,
    );
    ok('affiliate: deducted after WHT, over-commission rejected');
  }

  // 4. Rounding + input guards (money stays 2 decimals).
  {
    const rounded = calculateSettlementBreakdown({ grossAmount: 333.33, revenueShareRate: 0.7 });
    assert.equal(rounded.creatorGross, 233.33);
    assert.equal(rounded.platformFee, 100);
    assert.equal(
      Math.round((rounded.creatorGross + rounded.platformFee) * 100) / 100,
      rounded.grossAmount,
      'split sums back to gross at 2 decimals',
    );
    assert.throws(() => calculateSettlementBreakdown({ grossAmount: 0, revenueShareRate: 0.8 }), /positive/);
    assert.throws(() => calculateSettlementBreakdown({ grossAmount: 100, revenueShareRate: 1.2 }), /between 0 and 1/);
    ok('rounding: 2-decimal split, invalid inputs rejected');
  }

  // 5. Phase 082 compatibility: default stays the verbatim 3% math.
  {
    assert.deepEqual(calculate3PercentWithholding(10000), {
      grossAmount: 10000,
      taxRate: 3,
      taxWithheld: 300,
      netAmount: 9700,
    });
    assert.equal(calculate3PercentWithholding(10000, 'JURISTIC_PERSON').taxWithheld, 500);
    ok('compatibility: 082 default vector unchanged, juristic now 5%');
  }

  // 6. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-160-creator-finance-tax.md'), 'ADR-160 exists');
    assert.ok(existsSync('Phases/phase_160:creatoreconomy.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase160 contracts: ${passed} groups passed`);
}

main();
