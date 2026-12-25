import { SendInviteUsersMailMessage } from './SendInviteUsersMailMessage.service';

describe('SendInviteUsersMailMessage', () => {
  const originalDirname = global.__images_dirname;

  beforeEach(() => {
    global.__images_dirname = '/images';
  });
  afterEach(() => {
    global.__images_dirname = originalDirname;
  });

  it('fails when the mail could not be delivered', async () => {
    const send = jest.fn().mockRejectedValue(new Error('SMTP refused'));
    const service = new SendInviteUsersMailMessage(
      { send } as any,
      { getTenant: async () => ({ metadata: { name: 'Acme' } }) } as any,
      { get: () => 'http://localhost' } as any,
    );

    await expect(
      service.sendInviteMail(
        { firstName: 'A', lastName: 'B', email: 'a@example.com' } as any,
        { email: 'b@example.com', token: 'token' } as any,
      ),
    ).rejects.toThrow('SMTP refused');
  });
});
