import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';
import { Role, UserStatus, ApplicantProfile, EmployerProfile } from '@skillverify/shared';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async create(data: {
    email: string;
    password: string;
    role: Role;
    fullName?: string;
    phone?: string;
    companyName?: string;
    companyWebsite?: string;
    contactPerson?: string;
  }): Promise<UserDocument> {
    const existing = await this.userModel.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const createdUser = new this.userModel({
      email: data.email.toLowerCase(),
      passwordHash,
      role: data.role,
      status: UserStatus.ACTIVE,
      fullName: data.fullName,
      phone: data.phone,
      companyName: data.companyName,
      companyWebsite: data.companyWebsite,
      contactPerson: data.contactPerson,
      skills: [],
      education: [],
      experience: [],
    });

    return createdUser.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException(`User #${id} not found`);
    }
    return user;
  }

  async updateProfile(userId: string, updateData: Partial<User>): Promise<UserDocument> {
    const setPayload: Record<string, any> = { ...updateData };
    const unsetPayload: Record<string, 1> = {};

    if (updateData.publicSlug !== undefined) {
      const normalized = String(updateData.publicSlug || '').trim().toLowerCase();
      if (!normalized) {
        delete setPayload.publicSlug;
        unsetPayload.publicSlug = 1;
      } else {
        if (!/^[a-z0-9_-]{3,40}$/.test(normalized)) {
          throw new BadRequestException(
            'Public portfolio slug must be 3-40 characters (lowercase letters, numbers, hyphens, or underscores).',
          );
        }
        const existingSlug = await this.userModel
          .findOne({ publicSlug: normalized, _id: { $ne: userId } })
          .exec();
        if (existingSlug) {
          throw new ConflictException('This public portfolio URL slug is already taken');
        }
        setPayload.publicSlug = normalized;
      }
    }

    const updateOps: Record<string, any> = {};
    if (Object.keys(setPayload).length > 0) {
      updateOps.$set = setPayload;
    }
    if (Object.keys(unsetPayload).length > 0) {
      updateOps.$unset = unsetPayload;
    }

    try {
      const updated = await this.userModel
        .findByIdAndUpdate(userId, updateOps, { new: true })
        .exec();
      if (!updated) {
        throw new NotFoundException(`User #${userId} not found`);
      }
      return updated;
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ConflictException('This public portfolio URL slug is already taken');
      }
      throw err;
    }
  }

  async findAll(role?: Role): Promise<UserDocument[]> {
    const query = role ? { role } : {};
    return this.userModel.find(query).exec();
  }

  async updateStatus(userId: string, status: UserStatus): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: { status } }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException(`User #${userId} not found`);
    }
    return user;
  }

  async toggleBookmark(userId: string, jobId: string): Promise<string[]> {
    const user = await this.findById(userId);
    const bookmarks = user.bookmarkedJobIds || [];
    const exists = bookmarks.includes(jobId);
    const updatedBookmarks = exists
      ? bookmarks.filter((id) => id !== jobId)
      : [...bookmarks, jobId];

    await this.userModel.findByIdAndUpdate(userId, { $set: { bookmarkedJobIds: updatedBookmarks } });
    return updatedBookmarks;
  }

  async getBookmarks(userId: string): Promise<string[]> {
    const user = await this.findById(userId);
    return user.bookmarkedJobIds || [];
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.findById(userId);
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new ConflictException('Current password is incorrect');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new ConflictException('New password must be at least 6 characters long');
    }
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);
    await this.userModel.findByIdAndUpdate(userId, { $set: { passwordHash } });
  }

  async resetPassword(userId: string, newPassword: string): Promise<void> {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters long');
    }
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);
    await this.userModel.findByIdAndUpdate(userId, {
      $set: { passwordHash },
      $unset: { resetPasswordTokenHash: 1, resetPasswordExpiresAt: 1 },
    });
  }

  async setResetPasswordToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, {
        $set: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: expiresAt,
        },
      })
      .exec();
  }

  async consumeResetPasswordToken(tokenHash: string, newPassword: string): Promise<void> {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters long');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    const updatedUser = await this.userModel
      .findOneAndUpdate(
        {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: { $gt: new Date() },
        },
        {
          $set: { passwordHash },
          $unset: { resetPasswordTokenHash: 1, resetPasswordExpiresAt: 1 },
        },
        { new: true },
      )
      .exec();

    if (!updatedUser) {
      throw new BadRequestException(
        'Reset token has expired or is invalid. Please request a new one.',
      );
    }
  }
}
