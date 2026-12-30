import { ForbiddenException } from '@nestjs/common';
import { Ability } from '@casl/ability';
import { validateCanEditLinkTarget } from './_utils';
import { AbilitySubject } from '@/modules/Roles/Roles.types';

describe('validateCanEditLinkTarget', () => {
  const ability = new Ability([
    { action: 'Edit', subject: AbilitySubject.Bill },
    { action: 'View', subject: AbilitySubject.SaleInvoice },
  ]);

  it('allows the types of transactions the user can edit', () => {
    expect(() => validateCanEditLinkTarget(ability, 'Bill')).not.toThrow();
  });

  it('denies the ones the user can only view', () => {
    expect(() => validateCanEditLinkTarget(ability, 'SaleInvoice')).toThrow(
      ForbiddenException,
    );
  });
});
