import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { accountSelect } from '../auth/auth.select.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async updateMe(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: {
        id: userId,
        status: 'ACTIVE',
      },
      data: {
        profile: {
          update: {
            displayName: dto.displayName?.trim(),
            bio: dto.bio === undefined
              ? undefined
              : dto.bio?.trim() || null,
            location: dto.location === undefined
              ? undefined
              : dto.location?.trim() || null,
            website: dto.website === undefined
              ? undefined
              : dto.website?.trim() || null,
            visibility: dto.visibility,
            friendsVisibility: dto.friendsVisibility,
          },
        },
      },
      select: accountSelect,
    });
  }

  async getByUsername(
    viewerId: string,
    username: string,
  ) {
    return this.prisma.$transaction(async tx => {
      const user = await tx.user.findFirst({
        where: {
          username: username.trim().toLowerCase(),
          status: 'ACTIVE',
        },
        select: {
          id: true,
          username: true,
          createdAt: true,
          profile: {
            select: {
              displayName: true,
              bio: true,
              avatarUrl: true,
              coverUrl: true,
              location: true,
              website: true,
              visibility: true,
            },
          },
        },
      });

      if (!user || !user.profile) {
        throw new NotFoundException('Profile not found');
      }

      if (viewerId === user.id) {
        return user;
      }

      const blocked = await tx.block.findFirst({
        where: {
          OR: [
            {
              blockerId: viewerId,
              blockedId: user.id,
            },
            {
              blockerId: user.id,
              blockedId: viewerId,
            },
          ],
        },
        select: { id: true },
      });

      if (blocked) {
        throw new NotFoundException('Profile not found');
      }

      if (user.profile.visibility === 'PRIVATE') {
        throw new NotFoundException('Profile not found');
      }

      if (user.profile.visibility === 'FRIENDS') {
        const friendship = await tx.friendship.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              {
                senderId: viewerId,
                receiverId: user.id,
              },
              {
                senderId: user.id,
                receiverId: viewerId,
              },
            ],
          },
          select: { id: true },
        });

        if (!friendship) {
          throw new NotFoundException('Profile not found');
        }
      }

      return user;
    }, {
      isolationLevel: 'RepeatableRead',
    });
  }
}
