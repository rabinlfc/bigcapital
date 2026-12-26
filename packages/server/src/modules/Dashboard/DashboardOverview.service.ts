import type { Ability } from '@casl/ability';
import { Inject, Injectable } from '@nestjs/common';
import { raw } from 'objection';
import type { Model, QueryBuilder } from 'objection';
import { ItemAction } from '@/interfaces/Item';
import { BillAction } from '../Bills/Bills.types';
import { Bill } from '../Bills/models/Bill';
import { Customer } from '../Customers/models/Customer';
import {
  CustomerAction,
  VendorAction,
} from '../Customers/types/Customers.types';
import { Item } from '../Items/models/Item';
import { AbilitySubject } from '../Roles/Roles.types';
import { SaleEstimate } from '../SaleEstimates/models/SaleEstimate';
import { SaleEstimateAction } from '../SaleEstimates/types/SaleEstimates.types';
import { SaleInvoice } from '../SaleInvoices/models/SaleInvoice';
import { SaleInvoiceAction } from '../SaleInvoices/SaleInvoice.types';
import type { TenantModelProxy } from '../System/models/TenantBaseModel';
import { Vendor } from '../Vendors/models/Vendor';
import type { DashboardOverviewQueryDto } from './dtos/DashboardOverviewQuery.dto';
import type {
  DashboardOverviewKey,
  DashboardOverviewResponseDto,
} from './dtos/DashboardOverviewResponse.dto';

interface OverviewMetric {
  key: DashboardOverviewKey;
  action: string;
  subject: AbilitySubject;
  /** Records the list page shows by default. */
  query: () => QueryBuilder<Model>;
  dateColumn: string;
}

interface CountRow {
  recordsCount: number | string;
  openingCount: number | string;
}

@Injectable()
export class DashboardOverviewService {
  private readonly metrics: OverviewMetric[];

  constructor(
    @Inject(Item.name) itemModel: TenantModelProxy<typeof Item>,
    @Inject(Vendor.name) vendorModel: TenantModelProxy<typeof Vendor>,
    @Inject(Customer.name) customerModel: TenantModelProxy<typeof Customer>,
    @Inject(SaleInvoice.name)
    invoiceModel: TenantModelProxy<typeof SaleInvoice>,
    @Inject(SaleEstimate.name)
    estimateModel: TenantModelProxy<typeof SaleEstimate>,
    @Inject(Bill.name) billModel: TenantModelProxy<typeof Bill>,
  ) {
    this.metrics = [
      {
        key: 'items',
        action: ItemAction.VIEW,
        subject: AbilitySubject.Item,
        query: () => itemModel().query().where('active', true),
        dateColumn: 'createdAt',
      },
      {
        key: 'vendors',
        action: VendorAction.View,
        subject: AbilitySubject.Vendor,
        query: () => vendorModel().query().where('active', true),
        dateColumn: 'createdAt',
      },
      {
        key: 'customers',
        action: CustomerAction.View,
        subject: AbilitySubject.Customer,
        query: () => customerModel().query().where('active', true),
        dateColumn: 'createdAt',
      },
      {
        key: 'invoices',
        action: SaleInvoiceAction.View,
        subject: AbilitySubject.SaleInvoice,
        query: () => invoiceModel().query(),
        dateColumn: 'invoiceDate',
      },
      {
        key: 'estimates',
        action: SaleEstimateAction.View,
        subject: AbilitySubject.SaleEstimate,
        query: () => estimateModel().query(),
        dateColumn: 'estimateDate',
      },
      {
        key: 'bills',
        action: BillAction.View,
        subject: AbilitySubject.Bill,
        query: () => billModel().query(),
        dateColumn: 'billDate',
      },
    ];
  }

  /** Counts the resources the user can view, leaving out all others. */
  async getOverview(
    { fromDate }: DashboardOverviewQueryDto,
    ability: Ability,
  ): Promise<DashboardOverviewResponseDto> {
    const metrics = await Promise.all(
      this.metrics
        .filter(({ action, subject }) => ability.can(action, subject))
        .map(async ({ key, query, dateColumn }) => {
          const [row] = await query()
            .select(
              raw('COUNT(*)').as('recordsCount'),
              raw(
                'COALESCE(SUM(CASE WHEN ?? < ? THEN 1 ELSE 0 END), 0)',
                dateColumn,
                fromDate,
              ).as('openingCount'),
            )
            .toKnexQuery<CountRow>();

          return {
            key,
            total: Number(row.recordsCount),
            openingTotal: Number(row.openingCount),
          };
        }),
    );
    return { metrics };
  }
}
