import type { CategoryId, JobStatus, Locale, PlanId } from '@pointme/shared';
import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';

const TZ = 'timestamptz' as const;

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 20, unique: true }) phone: string;
  @Column({ type: 'varchar', length: 60, default: '' }) name: string;
  @Column({ type: 'varchar', length: 254, nullable: true }) email: string | null;
  @Column({ type: 'varchar', length: 2, default: 'rw' }) locale: Locale;
  @Column({ type: 'boolean', default: false }) isAdmin: boolean;
  @Column({ type: TZ, nullable: true }) suspendedAt: Date | null;
  @Column({ type: TZ, nullable: true }) deletedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @OneToOne('WorkerProfile', 'user') worker: WorkerProfile | null;
}

@Entity('worker_profiles')
@Index(['lat', 'lng'])
export class WorkerProfile {
  @PrimaryColumn('uuid') userId: string;
  @OneToOne(() => User, (u) => u.worker, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: 'varchar', length: 80 }) headline: string;
  @Column({ type: 'varchar', length: 20, array: true }) skills: CategoryId[];
  @Column({ type: 'double precision' }) lat: number;
  @Column({ type: 'double precision' }) lng: number;
  @Column({ type: 'int', default: 5 }) radiusKm: number;
  @Column({ type: 'boolean', default: true }) isAvailable: boolean;
  @Column({ type: TZ, nullable: true }) idVerifiedAt: Date | null;
  @Column({ type: 'int', default: 0 }) jobsCompleted: number;
  @Column({ type: 'int', default: 0 }) ratingSum: number;
  @Column({ type: 'int', default: 0 }) ratingCount: number;
}

@Entity('jobs')
@Index(['status', 'lat', 'lng'])
@Index(['clientId', 'createdAt'])
@Index(['workerId', 'createdAt'])
export class Job {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') clientId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'clientId' }) client: User;
  @Column({ type: 'uuid', nullable: true }) workerId: string | null;
  @ManyToOne(() => User) @JoinColumn({ name: 'workerId' }) worker: User | null;
  @Column({ type: 'varchar', length: 20 }) category: CategoryId;
  @Column({ type: 'varchar', length: 80 }) title: string;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ type: 'int' }) suggestedPrice: number;
  @Column({ type: 'int', nullable: true }) agreedPrice: number | null;
  @Column({ type: 'varchar', length: 10 }) urgency: 'now' | 'today' | 'flexible';
  @Column({ type: 'varchar', length: 12, default: 'open' }) status: JobStatus;
  @Column({ type: 'varchar', length: 80 }) area: string;
  @Column({ type: 'double precision' }) lat: number;
  @Column({ type: 'double precision' }) lng: number;
  @Column({ type: TZ, nullable: true }) matchedAt: Date | null;
  @Column({ type: TZ, nullable: true }) clientDoneAt: Date | null;
  @Column({ type: TZ, nullable: true }) workerDoneAt: Date | null;
  @Column({ type: TZ, nullable: true }) completedAt: Date | null;
  @Column({ type: TZ }) expiresAt: Date;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @OneToMany('Offer', 'job') offers: Offer[];
}

@Entity('offers')
@Unique(['jobId', 'workerId'])
export class Offer {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') jobId: string;
  @ManyToOne(() => Job, (j) => j.offers, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId' }) job: Job;
  @Column('uuid') workerId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'workerId' }) worker: User;
  @Column({ type: 'int' }) price: number;
  @Column({ type: 'int' }) etaMinutes: number;
  @Column({ type: 'varchar', length: 300, default: '' }) message: string;
  @Column({ type: 'varchar', length: 10, default: 'pending' }) status: 'pending' | 'accepted' | 'declined' | 'withdrawn';
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('messages')
@Index(['jobId', 'createdAt'])
export class Message {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') jobId: string;
  @ManyToOne(() => Job, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId' }) job: Job;
  @Column('uuid') senderId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'senderId' }) sender: User;
  @Column({ type: 'varchar', length: 1000 }) body: string;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('reviews')
@Unique(['jobId', 'authorId'])
@Check('"stars" BETWEEN 1 AND 5')
export class Review {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') jobId: string;
  @ManyToOne(() => Job, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId' }) job: Job;
  @Column('uuid') authorId: string;
  @Index() @Column('uuid') subjectId: string;
  @Column({ type: 'int' }) stars: number;
  @Column({ type: 'varchar', length: 500, default: '' }) comment: string;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('payments')
export class Payment {
  /** Doubles as the MoMo X-Reference-Id, which makes a retry idempotent. */
  @PrimaryColumn('uuid') id: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: 'varchar', length: 10 }) plan: PlanId;
  @Column({ type: 'int' }) amount: number;
  @Column({ type: 'varchar', length: 10 }) provider: string;
  @Column({ type: 'varchar', length: 10, default: 'pending' }) status: 'pending' | 'paid' | 'failed';
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('subscriptions')
@Index(['userId', 'endsAt'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: 'varchar', length: 10 }) plan: PlanId;
  @Column({ type: 'uuid', unique: true }) paymentId: string;
  @Column({ type: TZ }) startsAt: Date;
  @Column({ type: TZ }) endsAt: Date;
}

@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') jobId: string;
  @ManyToOne(() => Job) @JoinColumn({ name: 'jobId' }) job: Job;
  @Column('uuid') reporterId: string;
  @Column('uuid') subjectId: string;
  @Column({ type: 'varchar', length: 10 }) reason: string;
  @Column({ type: 'varchar', length: 1000, default: '' }) details: string;
  @Column({ type: 'varchar', length: 500, nullable: true }) resolution: string | null;
  @Column({ type: TZ, nullable: true }) resolvedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('otp_codes')
export class OtpCode {
  @PrimaryColumn({ type: 'varchar', length: 20 }) phone: string;
  @Column({ type: 'varchar', length: 64 }) codeHash: string;
  @Column({ type: 'int', default: 0 }) attempts: number;
  @Column({ type: TZ }) expiresAt: Date;
  @Column({ type: TZ }) sentAt: Date;
}

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryColumn({ type: 'varchar', length: 64 }) tokenHash: string;
  @Index() @Column('uuid') familyId: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: TZ }) expiresAt: Date;
  @Column({ type: TZ, nullable: true }) usedAt: Date | null;
}

@Entity('push_tokens')
export class PushToken {
  @PrimaryColumn({ type: 'varchar', length: 200 }) token: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
}

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') actorId: string;
  @Column({ type: 'varchar', length: 40 }) action: string;
  @Column({ type: 'varchar', length: 60 }) targetId: string;
  @Column({ type: 'jsonb', default: {} }) data: Record<string, unknown>;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

export const ENTITIES = [User, WorkerProfile, Job, Offer, Message, Review, Payment, Subscription, Report, OtpCode, RefreshToken, PushToken, AuditLog];
