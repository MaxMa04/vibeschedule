import { Injectable } from '@nestjs/common';
import {
  ApplicationStatus,
  ClipperTaskKind,
  Prisma,
  Role,
} from '@prisma/client';
import { PrismaRepository } from '@vibeschedule/nestjs-libraries/database/prisma/prisma.service';

const appSelect = {
  select: { id: true, name: true, brief: true, deletedAt: true },
} as const;

const taskSelect = {
  id: true,
  kind: true,
  title: true,
  description: true,
  forTeam: true,
  doneAt: true,
  createdAt: true,
} as const;

const accountSelect = {
  id: true,
  userId: true,
  position: true,
  name: true,
  username: true,
  bio: true,
  avatar: true,
  topic: true,
  searchTerms: true,
  createdOn: true,
  warmups: true,
  fypOkAt: true,
  app: appSelect,
  integration: {
    select: {
      id: true,
      internalId: true,
      name: true,
      customName: true,
      profile: true,
      handle: true,
      providerIdentifier: true,
      picture: true,
      disabled: true,
      deletedAt: true,
      appId: true,
      clipPostsPerDay: true,
      app: appSelect,
    },
  },
  tasks: {
    orderBy: { createdAt: 'asc' },
    select: taskSelect,
  },
} as const;

export type ClipperAccountRow = Prisma.ClipperAccountGetPayload<{
  select: typeof accountSelect;
}>;

export type ClipperTaskRow = Prisma.ClipperTaskGetPayload<{
  select: typeof taskSelect;
}>;

const memberSelect = {
  clipperAccounts: true,
  payoutName: true,
  payoutIban: true,
  createdAt: true,
  manager: { select: { id: true, name: true, email: true, phone: true } },
  user: { select: { id: true, name: true, email: true, phone: true } },
} as const;

const applicationSelect = {
  id: true,
  status: true,
  name: true,
  email: true,
  phone: true,
  age: true,
  device: true,
  accounts: true,
  experience: true,
  source: true,
  userId: true,
  decidedAt: true,
  createdAt: true,
} as const;

// Applications from the public page and the accounts clippers run for us
@Injectable()
export class ClipperRepository {
  constructor(
    private _application: PrismaRepository<'clipperApplication'>,
    private _account: PrismaRepository<'clipperAccount'>,
    private _task: PrismaRepository<'clipperTask'>,
    private _organization: PrismaRepository<'organization'>,
    private _userIntegration: PrismaRepository<'userIntegration'>,
    private _userOrg: PrismaRepository<'userOrganization'>,
    private _integration: PrismaRepository<'integration'>,
    private _post: PrismaRepository<'post'>,
    private _app: PrismaRepository<'app'>,
    private _integrationFormat: PrismaRepository<'integrationFormat'>
  ) {}

  // there is exactly one workspace, the public page applies to it
  workspace() {
    return this._organization.model.organization.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
  }

  createApplication(
    orgId: string,
    data: Omit<
      Prisma.ClipperApplicationUncheckedCreateInput,
      'orgId' | 'id' | 'status'
    >
  ) {
    return this._application.model.clipperApplication.create({
      data: { ...data, orgId },
      select: { id: true },
    });
  }

  pendingApplication(orgId: string, email: string) {
    return this._application.model.clipperApplication.findFirst({
      where: {
        orgId,
        status: ApplicationStatus.PENDING,
        email: { equals: email, mode: 'insensitive' },
      },
      select: { id: true },
    });
  }

  // the newest application of an address, with its password for the login hint
  latestApplication(email: string) {
    return this._application.model.clipperApplication.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { status: true, password: true },
    });
  }

  applications(orgId: string) {
    return this._application.model.clipperApplication.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: applicationSelect,
    });
  }

  getApplication(orgId: string, id: string) {
    return this._application.model.clipperApplication.findFirst({
      where: { orgId, id },
      select: { ...applicationSelect, password: true },
    });
  }

  // only a pending application can be decided, so a double click does nothing
  async decideApplication(
    orgId: string,
    id: string,
    status: ApplicationStatus,
    userId?: string
  ) {
    const { count } =
      await this._application.model.clipperApplication.updateMany({
        where: { orgId, id, status: ApplicationStatus.PENDING },
        data: { status, userId, decidedAt: new Date() },
      });
    return count > 0;
  }

  accounts(orgId: string, userId: string) {
    return this._account.model.clipperAccount.findMany({
      where: { orgId, userId },
      orderBy: { position: 'asc' },
      select: accountSelect,
    });
  }

  allAccounts(orgId: string) {
    return this._account.model.clipperAccount.findMany({
      where: { orgId },
      orderBy: [{ userId: 'asc' }, { position: 'asc' }],
      select: accountSelect,
    });
  }

  getAccount(orgId: string, id: string) {
    return this._account.model.clipperAccount.findFirst({
      where: { orgId, id },
      select: accountSelect,
    });
  }

  async createAccounts(orgId: string, userId: string, positions: number[]) {
    await this._account.model.clipperAccount.createMany({
      data: positions.map((position) => ({ orgId, userId, position })),
      skipDuplicates: true,
    });
  }

  async deleteAccounts(ids: string[]) {
    await this._account.model.clipperAccount.deleteMany({
      where: { id: { in: ids } },
    });
  }

  updateAccount(id: string, data: Prisma.ClipperAccountUncheckedUpdateInput) {
    return this._account.model.clipperAccount.update({
      where: { id },
      data,
      select: accountSelect,
    });
  }

  // userId: the clipper, accountId: null for a general task
  createTask(
    orgId: string,
    target: { userId: string; accountId: string | null },
    data: {
      kind: ClipperTaskKind;
      title: string;
      description?: string | null;
      forTeam?: boolean;
    }
  ) {
    return this._task.model.clipperTask.create({
      data: { ...data, ...target, orgId },
      select: { id: true },
    });
  }

  // tasks about the clipper in general, not about one account
  generalTasks(orgId: string, userIds: string[]) {
    return this._task.model.clipperTask.findMany({
      where: { orgId, accountId: null, userId: { in: userIds } },
      orderBy: { createdAt: 'asc' },
      select: { ...taskSelect, userId: true },
    });
  }

  // with the clipper it belongs to, for the owner check
  getTask(orgId: string, id: string) {
    return this._task.model.clipperTask.findFirst({
      where: { orgId, id },
      select: {
        id: true,
        kind: true,
        doneAt: true,
        forTeam: true,
        userId: true,
        account: { select: { id: true, userId: true } },
      },
    });
  }

  async updateTask(id: string, data: Prisma.ClipperTaskUncheckedUpdateInput) {
    await this._task.model.clipperTask.update({
      where: { id },
      data,
      select: { id: true },
    });
  }

  async deleteTask(id: string) {
    await this._task.model.clipperTask.delete({
      where: { id },
      select: { id: true },
    });
  }

  async deleteAccountTasks(accountId: string) {
    await this._task.model.clipperTask.deleteMany({ where: { accountId } });
  }

  // a channel belongs to at most one account, a newer link moves it
  async linkChannel(accountId: string, integrationId: string) {
    await this._account.model.clipperAccount.updateMany({
      where: { integrationId, id: { not: accountId } },
      data: { integrationId: null },
    });
    await this._account.model.clipperAccount.update({
      where: { id: accountId },
      data: { integrationId },
      select: { id: true },
    });
  }

  // The channel of an account that is not connected yet (pending.channel.ts):
  // made with its clipper, by hand only and the SOP fee, like a channel a
  // clipper gets (ChannelUsersService.handToClipper). Safe to run twice at
  // once, and a removed one comes back.
  async ensurePendingChannel(
    orgId: string,
    account: { id: string; userId: string },
    data: {
      internalId: string;
      name: string;
      profile: string | null;
      picture: string | null;
      appId: string | null;
      clipFeeCents: number;
    }
  ) {
    const { internalId, ...fields } = data;
    await this._integration.model.integration.createMany({
      data: [
        {
          ...fields,
          organizationId: orgId,
          internalId,
          providerIdentifier: 'tiktok',
          manualOnly: true,
        },
      ],
      skipDuplicates: true,
    });
    const channel = await this._integration.model.integration.findUniqueOrThrow(
      {
        where: { organizationId_internalId: { organizationId: orgId, internalId } },
        select: { id: true, deletedAt: true },
      }
    );
    if (channel.deletedAt) {
      await this._integration.model.integration.update({
        where: { id: channel.id },
        data: { deletedAt: null, disabled: false, manualOnly: true },
        select: { id: true },
      });
    }
    await this._userIntegration.model.userIntegration.createMany({
      data: [{ userId: account.userId, integrationId: channel.id }],
      skipDuplicates: true,
    });
    await this.linkChannel(account.id, channel.id);
    return channel.id;
  }

  // name, picture and username of a pending channel follow the profile we
  // hand out, until the account is connected
  async updatePendingChannel(
    id: string,
    data: { name: string; profile: string | null; picture: string | null }
  ) {
    await this._integration.model.integration.update({
      where: { id },
      data,
      select: { id: true },
    });
  }

  // A connected channel came to an account that still had its pending one:
  // the planned posts and formats move over, the pending channel goes away
  async mergePendingChannel(pendingId: string, channelId: string) {
    await this._post.model.post.updateMany({
      where: { integrationId: pendingId },
      data: { integrationId: channelId },
    });
    const formats = await this._integrationFormat.model.integrationFormat.findMany({
      where: { integrationId: pendingId },
      select: { formatId: true, status: true, note: true, position: true },
    });
    if (formats.length) {
      await this._integrationFormat.model.integrationFormat.createMany({
        data: formats.map((format) => ({ ...format, integrationId: channelId })),
        skipDuplicates: true,
      });
    }
    // a handle entered before connecting, until the feed tells the real one
    const { handle } =
      (await this._integration.model.integration.findUnique({
        where: { id: pendingId },
        select: { handle: true },
      })) || {};
    if (handle) {
      await this._integration.model.integration.updateMany({
        where: { id: channelId, handle: null },
        data: { handle },
      });
    }
    // cascades its responsible users and formats
    await this._integration.model.integration.delete({
      where: { id: pendingId },
      select: { id: true },
    });
  }

  // a pending channel without a single post, also deleted ones
  async pendingChannelUnused(id: string) {
    return !(await this._post.model.post.count({ where: { integrationId: id } }));
  }

  async removePendingChannels(ids: string[]) {
    if (ids.length) {
      await this._integration.model.integration.deleteMany({
        where: { id: { in: ids } },
      });
    }
  }

  // the TikTok channels a clipper is responsible for, oldest first
  userChannelIds(orgId: string, userId: string) {
    return this._userIntegration.model.userIntegration.findMany({
      where: {
        userId,
        integration: {
          organizationId: orgId,
          deletedAt: null,
          providerIdentifier: 'tiktok',
        },
      },
      orderBy: { integration: { createdAt: 'asc' } },
      select: { integrationId: true },
    });
  }

  clipperMember(orgId: string, userId: string) {
    return this._userOrg.model.userOrganization.findFirst({
      where: { organizationId: orgId, userId, role: Role.CLIPPER },
      select: memberSelect,
    });
  }

  clipperMembers(orgId: string) {
    return this._userOrg.model.userOrganization.findMany({
      where: { organizationId: orgId, role: Role.CLIPPER },
      orderBy: { createdAt: 'asc' },
      select: memberSelect,
    });
  }

  // only someone from the team (ADMIN or USER) looks after clippers
  teamMember(orgId: string, userId: string) {
    return this._userOrg.model.userOrganization.findFirst({
      where: {
        organizationId: orgId,
        userId,
        role: { in: [Role.ADMIN, Role.USER] },
      },
      select: { userId: true },
    });
  }

  async setManager(orgId: string, userId: string, managerId: string | null) {
    const { count } = await this._userOrg.model.userOrganization.updateMany({
      where: { organizationId: orgId, userId, role: Role.CLIPPER },
      data: { managerId },
    });
    return count > 0;
  }

  getApp(orgId: string, id: string) {
    return this._app.model.app.findFirst({
      where: { orgId, id, deletedAt: null },
      select: { id: true },
    });
  }

  // the channel runs for the app of its account
  async setChannelApp(integrationId: string, appId: string | null) {
    await this._integration.model.integration.update({
      where: { id: integrationId },
      data: { appId },
      select: { id: true },
    });
  }

  // when posts were marked as posted since a time, for the posts of the day
  postedSince(orgId: string, integrationIds: string[], since: Date) {
    if (!integrationIds.length) {
      return Promise.resolve([]);
    }
    return this._post.model.post.findMany({
      where: {
        organizationId: orgId,
        integrationId: { in: integrationIds },
        deletedAt: null,
        postedAt: { gte: since },
      },
      select: { integrationId: true, postedAt: true },
    });
  }

  async setPayout(
    orgId: string,
    userId: string,
    payout: { payoutName: string; payoutIban: string }
  ) {
    await this._userOrg.model.userOrganization.updateMany({
      where: { organizationId: orgId, userId },
      data: payout,
    });
  }
}
