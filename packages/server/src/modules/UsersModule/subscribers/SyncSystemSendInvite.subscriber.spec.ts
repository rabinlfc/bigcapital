import { events } from '@/common/events/events';
import { SyncSystemSendInviteSubscriber } from './SyncSystemSendInvite.subscriber';

describe('SyncSystemSendInviteSubscriber', () => {
  it('sends the mail of a resent invitation with the new token only', async () => {
    const invitingUser = { id: 1, systemUserId: 10 };
    const user = { id: 2, systemUserId: 20, email: 'invited@example.com' };

    const patch = jest.fn();
    const findOne = jest.fn().mockResolvedValue(invitingUser);
    const tenantUsers = { findOne, findById: () => ({ patch }) };

    const clearTokens = jest.fn();
    const where = jest.fn(() => ({ delete: clearTokens }));
    const insert = jest.fn(async (values) => ({ id: 5, ...values }));
    const emitAsync = jest.fn();

    const subscriber = new SyncSystemSendInviteSubscriber(
      (() => ({ query: () => tenantUsers })) as any,
      {} as any,
      { query: () => ({ where, insert }) } as any,
      { emitAsync } as any,
      { getSystemUser: async () => ({ id: 10, tenantId: 3 }) } as any,
    );
    await subscriber.syncResendInviteSystemUser({
      inviteToken: 'new-token',
      user: user as any,
    });

    expect(where).toHaveBeenCalledWith({ userId: 20, tenantId: 3 });
    expect(clearTokens).toHaveBeenCalledTimes(1);
    expect(findOne).toHaveBeenCalledWith({ systemUserId: 10 });
    expect(patch).toHaveBeenCalledWith({ invitedAt: expect.any(Date) });
    expect(emitAsync).toHaveBeenCalledWith(
      events.inviteUser.sendInviteTenantSynced,
      {
        invite: expect.objectContaining({
          email: user.email,
          token: 'new-token',
        }),
        user,
        invitingUser,
      },
    );
  });
});
