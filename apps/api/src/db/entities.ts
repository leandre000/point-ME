import type { CategoryId, EndorseRelation, InviteDoubt, InviteStep, InviteState, JobStatus, Role, SupportStatus, SupportTopic, Locale, MessageKey, PlanId, VoiceType, AlertType, HoursView, SpokenLanguage } from '@pointme/shared';
import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryColumn, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

const TZ = 'timestamptz' as const;

@Entity('users')
@Unique('UQ_users_invite_code', ['inviteCode'])
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 20, unique: true, nullable: true }) phone: string | null;
  @Column({ type: 'varchar', length: 60, default: '' }) name: string;
  /** What the person typed for a matched person to call. Not proven, not unique, and it must never sign anyone in. */
  @Column({ type: 'varchar', length: 20, nullable: true }) contactPhone: string | null;
  /** For receipts. Typed by the person and never proven, so it must not open an account. */
  @Column({ type: 'varchar', length: 254, nullable: true }) email: string | null;
  /** Proven by a code or by Google. This one signs in. */
  @Column({ type: 'varchar', length: 254, unique: true, nullable: true }) loginEmail: string | null;
  @Column({ type: 'varchar', length: 255, unique: true, nullable: true }) googleId: string | null;
  @Column({ type: 'varchar', length: 2, default: 'rw' }) locale: Locale;
  /** The neighbourhood, languages and photo the person chose to show. */
  @Column({ type: 'varchar', length: 60, nullable: true }) area: string | null;
  @Column({ type: 'varchar', length: 2, array: true, default: () => "'{}'" }) languages: SpokenLanguage[];
  @Column({ type: 'uuid', nullable: true }) photoId: string | null;
  @Column({ type: 'varchar', length: 10, array: true, default: () => "'{}'" }) mutedAlerts: AlertType[];
  /** Made the first time the person opens the invite page. */
  @Column({ type: 'varchar', length: 8, nullable: true, select: false }) inviteCode?: string | null;
  @Column({ type: 'varchar', length: 10, default: 'member' }) role: Role;
  /** For the previous release. Read the role with `roleOf` and write both with `asRole`: see common/roles.ts. */
  @Column({ type: 'boolean', default: false }) isAdmin: boolean;
  @Column({ type: TZ, nullable: true }) suspendedAt: Date | null;
  @Column({ type: TZ, nullable: true }) deletedAt: Date | null;
  /** The end of the last month of Gold that was paid for. A member while it is in the future. */
  @Column({ type: TZ, nullable: true }) goldEndsAt: Date | null;
  /** When they were last asked what they think of PointMe. */
  @Column({ type: TZ, nullable: true }) rateAskedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @OneToOne('WorkerProfile', 'user') worker: WorkerProfile | null;
}

@Entity('worker_profiles')
@Index(['lat', 'lng'])
@Unique('UQ_worker_profiles_slug', ['publicSlug'])
@Unique('UQ_worker_profiles_endorse', ['endorseToken'])
export class WorkerProfile {
  @PrimaryColumn('uuid') userId: string;
  @OneToOne(() => User, (u) => u.worker, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: 'varchar', length: 80 }) headline: string;
  @Column({ type: 'varchar', length: 20, array: true }) skills: CategoryId[];
  /** Services whose licence staff have seen. */
  @Column({ type: 'varchar', length: 20, array: true, default: () => "'{}'" }) licences: CategoryId[];
  @Column({ type: 'double precision' }) lat: number;
  @Column({ type: 'double precision' }) lng: number;
  @Column({ type: 'int', default: 5 }) radiusKm: number;
  @Column({ type: 'boolean', default: true }) isAvailable: boolean;
  @Column({ type: 'jsonb', nullable: true }) hours: HoursView | null;
  @Column({ type: TZ, nullable: true }) idVerifiedAt: Date | null;
  @Column({ type: 'int', default: 0 }) jobsCompleted: number;
  @Column({ type: 'int', default: 0 }) ratingSum: number;
  @Column({ type: 'int', default: 0 }) ratingCount: number;
  @Column({ type: 'varchar', length: 600, default: '' }) about: string;
  /** Skills in the worker's own words, beside the services of the catalogue. */
  @Column({ type: 'varchar', length: 40, array: true, default: () => "'{}'" }) talents: string[];
  /** The address of the public page. It works only while `publicAt` is set. */
  @Column({ type: 'varchar', length: 24, nullable: true }) publicSlug: string | null;
  @Column({ type: TZ, nullable: true }) publicAt: Date | null;
  /** The end of the private link for endorsements. */
  @Column({ type: 'varchar', length: 32, nullable: true }) endorseToken: string | null;
}

@Entity('jobs')
@Index(['status', 'lat', 'lng'])
@Index(['clientId', 'createdAt'])
@Index(['workerId', 'createdAt'])
@Index('IDX_jobs_status_expires', ['status', 'expiresAt'])
@Unique('UQ_jobs_client_request', ['clientId', 'requestKey'])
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
  /** Set by the client so that a repeated submission finds the first job. */
  @Column({ type: 'uuid', nullable: true }) requestKey: string | null;
  /** Gold members nearby were told already. The others are told at this time. */
  @Column({ type: TZ, nullable: true }) tellLaterAt: Date | null;
  /** When the client wants the worker to come. Only for jobs that are not urgent. */
  @Column({ type: TZ, nullable: true }) startsAt: Date | null;
  /** A worker the client asked for by name. Everyone else nearby can still answer. */
  @Column({ type: 'uuid', nullable: true }) askedWorkerId: string | null;
  @Column({ type: TZ, nullable: true }) remindedAt: Date | null;
  @OneToMany('Offer', 'job') offers: Offer[];
  @OneToMany('JobPhoto', 'job') photos: JobPhoto[];
  @OneToOne('JobVoice', 'job') voice: JobVoice | null;
}

@Entity('job_photos')
export class JobPhoto {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_job_photos' }) id: string;
  @Index('IDX_job_photos_job') @Column('uuid') jobId: string;
  @ManyToOne(() => Job, (j) => j.photos, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId', foreignKeyConstraintName: 'FK_job_photos_job' }) job: Job;
  /** Where the bytes are: this table or S3-compatible storage. */
  @Column({ type: 'varchar', length: 4 }) storage: 'db' | 's3';
  /** Never loaded with the job. Only the photo route selects it. */
  @Column({ type: 'bytea', nullable: true, select: false }) data: Buffer | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** One voice note per job. Same storage rules as photos. */
@Entity('job_voices')
@Unique('UQ_job_voices_job', ['jobId'])
export class JobVoice {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_job_voices' }) id: string;
  @Column('uuid') jobId: string;
  @OneToOne(() => Job, (j) => j.voice, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId', foreignKeyConstraintName: 'FK_job_voices_job' }) job: Job;
  @Column({ type: 'varchar', length: 4 }) type: VoiceType;
  @Column('int') seconds: number;
  @Column({ type: 'varchar', length: 4 }) storage: 'db' | 's3';
  /** Never loaded with the job. Only the voice route selects it. */
  @Column({ type: 'bytea', nullable: true, select: false }) data: Buffer | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('alerts')
@Index('IDX_alerts_user_created', ['userId', 'createdAt'])
export class Alert {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_alerts' }) id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_alerts_user' }) user: User;
  @Column({ type: 'uuid', nullable: true }) jobId: string | null;
  @ManyToOne(() => Job, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId', foreignKeyConstraintName: 'FK_alerts_job' }) job: Job | null;
  /** A text key plus its values, so each reader sees it in their own language. */
  @Column({ type: 'varchar', length: 30 }) key: MessageKey;
  @Column({ type: 'jsonb', default: {} }) values: Record<string, string>;
  @Column({ type: TZ, nullable: true }) readAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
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
  /** The part of the price that is for materials. 0 when the worker did not say. */
  @Column({ type: 'int', default: 0 }) materials: number;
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
@Index('IDX_payments_status_created', ['status', 'createdAt'])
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
  /** The phone number or email address the code went to. The column kept its first name. */
  @PrimaryColumn({ type: 'varchar', length: 254 }) phone: string;
  @Column({ type: 'varchar', length: 64 }) codeHash: string;
  @Column({ type: 'int', default: 0 }) attempts: number;
  @Column({ type: TZ }) expiresAt: Date;
  @Column({ type: TZ }) sentAt: Date;
}

/** What Google said about someone, kept for two minutes until the app or website that asked collects it. */
/** How many emails went out today, by keyed hash, so the free allowance lasts and no address is kept. */
@Entity('email_counts')
export class EmailCount {
  @PrimaryColumn({ type: 'date' }) day: string;
  @PrimaryColumn({ type: 'varchar', length: 64 }) key: string;
  @Column({ type: 'int', default: 0 }) sent: number;
}

@Entity('google_codes')
export class GoogleCode {
  @PrimaryColumn({ type: 'varchar', length: 64 }) codeHash: string;
  @Column({ type: 'varchar', length: 64 }) challenge: string;
  @Column({ type: 'varchar', length: 255 }) googleId: string;
  @Column({ type: 'varchar', length: 254, nullable: true }) email: string | null;
  @Column({ type: 'boolean' }) ownsEmail: boolean;
  @Column({ type: 'varchar', length: 60 }) name: string;
  @Column({ type: TZ }) expiresAt: Date;
}

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryColumn({ type: 'varchar', length: 64 }) tokenHash: string;
  @Index() @Column('uuid') familyId: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  @Column({ type: TZ }) expiresAt: Date;
  @Column({ type: TZ, nullable: true }) usedAt: Date | null;
  /** Such as "Chrome, Windows". Shown to the owner only. */
  @Column({ type: 'varchar', length: 40, default: '' }) device: string;
  /** When the person proved who they are. Renewing the token does not change it. Empty: from before this was kept. */
  @Column({ type: TZ, nullable: true }) signedInAt: Date | null;
  /** When a super admin gave the password for the staff pages in this session. */
  @Column({ type: TZ, nullable: true }) staffAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Apart from the account, so no other query can carry a hash along. */
@Entity('passwords')
export class Password {
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: 'PK_passwords' }) userId: string;
  @OneToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_passwords_user' }) user: User;
  @Column({ type: 'varchar', length: 200 }) hash: string;
  /** Long enough for a super admin. */
  @Column({ type: 'boolean' }) long: boolean;
  @Column({ type: TZ, default: () => 'now()' }) changedAt: Date;
}

/** Tries with a password in the last quarter of an hour, by keyed hash. */
@Entity('password_tries')
export class PasswordTry {
  @PrimaryColumn({ type: 'varchar', length: 64, primaryKeyConstraintName: 'PK_password_tries' }) key: string;
  @Column({ type: 'int' }) tries: number;
  @Column({ type: TZ }) until: Date;
}

/** Phones and browsers where a super admin has opened the staff pages. */
@Entity('staff_devices')
export class StaffDevice {
  @PrimaryColumn({ type: 'varchar', length: 64, primaryKeyConstraintName: 'PK_staff_devices' }) tokenHash: string;
  @Index('IDX_staff_devices_user') @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_staff_devices_user' }) user: User;
  @Column({ type: 'varchar', length: 40, default: '' }) name: string;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @Column({ type: TZ, default: () => 'now()' }) usedAt: Date;
}

@Entity('push_tokens')
export class PushToken {
  @PrimaryColumn({ type: 'varchar', length: 200 }) token: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  /** The sign-in this phone belongs to, so signing it out also stops its alerts. Empty for tokens from before. */
  @Column({ type: 'uuid', nullable: true }) familyId: string | null;
}

/** The face on a profile. The user row names the current one. */
@Entity('user_photos')
export class UserPhoto {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_user_photos' }) id: string;
  @Index('IDX_user_photos_user') @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_user_photos_user' }) user: User;
  @Column({ type: 'varchar', length: 4 }) storage: 'db' | 's3';
  @Column({ type: 'bytea', nullable: true, select: false }) data: Buffer | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Two people who should not meet through PointMe again. Only the one who blocked sees it. */
@Entity('blocks')
@Index('IDX_blocks_blocked', ['blockedId'])
export class Block {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_blocks' }) blockerId: string;
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_blocks' }) blockedId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'blockerId', foreignKeyConstraintName: 'FK_blocks_blocker' }) blocker: User;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'blockedId', foreignKeyConstraintName: 'FK_blocks_blocked' }) blocked: User;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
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

/** People a client wants to hire again. Only that client sees the list. */
@Entity('saved_workers')
@Index('IDX_saved_workers_worker', ['workerId'])
export class SavedWorker {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_saved_workers' }) clientId: string;
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_saved_workers' }) workerId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'clientId', foreignKeyConstraintName: 'FK_saved_workers_client' }) client: User;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'workerId', foreignKeyConstraintName: 'FK_saved_workers_worker' }) worker: User;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Jobs a worker keeps for later. Only that worker sees the list. */
@Entity('saved_jobs')
@Index('IDX_saved_jobs_job', ['jobId'])
export class SavedJob {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_saved_jobs' }) userId: string;
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_saved_jobs' }) jobId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_saved_jobs_user' }) user: User;
  @ManyToOne(() => Job, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobId', foreignKeyConstraintName: 'FK_saved_jobs_job' }) job: Job;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Someone who looked for a service nobody near them offers: see waits.ts. The place is the neighbourhood, not the house. */
@Entity('service_waits')
@Index('IDX_service_waits_category', ['category'])
export class ServiceWait {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_service_waits' }) userId: string;
  @PrimaryColumn({ type: 'varchar', length: 20, primaryKeyConstraintName: 'PK_service_waits' }) category: CategoryId;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_service_waits_user' }) user: User;
  @Column({ type: 'double precision' }) lat: number;
  @Column({ type: 'double precision' }) lng: number;
  @Column({ type: 'int' }) radiusKm: number;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Files in the bucket that still have to be deleted: see storage.ts. */
@Entity('file_removals')
export class FileRemoval {
  @PrimaryColumn({ type: 'varchar', length: 60, primaryKeyConstraintName: 'PK_file_removals' }) key: string;
  @Column({ type: TZ, default: () => 'now()' }) after: Date;
}

/** Someone asks PointMe for help, signed in or not. See support.ts. */
@Entity('support_tickets')
@Index('IDX_support_tickets_status', ['status', 'updatedAt'])
@Unique('UQ_support_tickets_request', ['requestKey'])
export class SupportTicket {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_support_tickets' }) id: string;
  /** The short number people see. It gives no access to anything. */
  @Column({ type: 'int', generated: 'increment' }) number: number;
  @Index('IDX_support_tickets_user') @Column({ type: 'uuid', nullable: true }) userId: string | null;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_support_tickets_user' }) user: User | null;
  @Column({ type: 'varchar', length: 12 }) topic: SupportTopic;
  /** Where the answer goes. Typed, not proven, so it never links the request to an account. */
  @Column({ type: 'varchar', length: 254 }) email: string;
  @Column({ type: 'varchar', length: 2 }) locale: Locale;
  @Column({ type: 'uuid', nullable: true }) jobId: string | null;
  @ManyToOne(() => Job, { onDelete: 'SET NULL' }) @JoinColumn({ name: 'jobId', foreignKeyConstraintName: 'FK_support_tickets_job' }) job: Job | null;
  @Column({ type: 'varchar', length: 8, default: 'new' }) status: SupportStatus;
  @Column({ type: 'uuid', nullable: true }) assigneeId: string | null;
  @ManyToOne(() => User, { onDelete: 'SET NULL' }) @JoinColumn({ name: 'assigneeId', foreignKeyConstraintName: 'FK_support_tickets_assignee' }) assignee: User | null;
  /** Set by the sender, so pressing Send twice makes one request. */
  @Column('uuid') requestKey: string;
  /** When staff were told by email about the newest message. Empty: still to send. */
  @Column({ type: TZ, nullable: true }) mailedAt: Date | null;
  @Column({ type: 'int', default: 0 }) mailTries: number;
  @Column({ type: TZ, default: () => 'now()' }) mailAfter: Date;
  @Column({ type: TZ, nullable: true }) solvedAt: Date | null;
  /** When its owner last opened it. A later answer is a new one. */
  @Column({ type: TZ, nullable: true }) seenAt: Date | null;
  /** 2: about safety. 1: from a Gold member. Staff see the highest first. */
  @Column({ type: 'int', default: 0 }) priority: number;
  /** Cancelled by its owner. The status is then "solved", which older releases understand. */
  @Column({ type: TZ, nullable: true }) cancelledAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @UpdateDateColumn({ type: TZ }) updatedAt: Date;
  @OneToMany('SupportMessage', 'ticket') messages: SupportMessage[];
}

@Entity('support_messages')
@Index('IDX_support_messages_ticket', ['ticketId', 'createdAt'])
export class SupportMessage {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_support_messages' }) id: string;
  @Column('uuid') ticketId: string;
  @ManyToOne(() => SupportTicket, (x) => x.messages, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'ticketId', foreignKeyConstraintName: 'FK_support_messages_ticket' }) ticket: SupportTicket;
  /** Empty when the person wrote it. */
  @Column({ type: 'uuid', nullable: true }) staffId: string | null;
  /** A note between staff. The person never sees it. */
  @Column({ type: 'boolean', default: false }) private: boolean;
  @Column({ type: 'varchar', length: 2000 }) body: string;
  @Column({ type: TZ, nullable: true }) mailedAt: Date | null;
  @Column({ type: 'int', default: 0 }) mailTries: number;
  @Column({ type: TZ, default: () => 'now()' }) mailAfter: Date;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** An error of the server, the website or the app. Never says who, or what they wrote. */
@Entity('problems')
@Index('IDX_problems_created', ['createdAt'])
export class Problem {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_problems' }) id: string;
  @Column({ type: 'varchar', length: 10 }) source: 'server' | 'web' | 'app';
  @Column({ type: 'varchar', length: 80 }) what: string;
  @Column({ type: 'varchar', length: 160 }) place: string;
  @Column({ type: 'uuid', nullable: true }) requestId: string | null;
  @Column({ type: 'varchar', length: 20 }) version: string;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** The last time something happened: a backup, a release, a warning. */
@Entity('marks')
export class MarkRow {
  @PrimaryColumn({ type: 'varchar', length: 20, primaryKeyConstraintName: 'PK_marks' }) key: string;
  @Column({ type: TZ }) at: Date;
  @Column({ type: 'varchar', length: 80, default: '' }) note: string;
}

/** Where staff meet workers. Only the super admin changes them. */
@Entity('meeting_places')
export class MeetingPlace {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_meeting_places' }) id: string;
  @Column({ type: 'varchar', length: 80 }) name: string;
  @Column({ type: 'varchar', length: 80 }) area: string;
  @Column({ type: 'varchar', length: 200, default: '' }) directions: string;
  /** Monday is 1. */
  @Column({ type: 'smallint', array: true }) days: number[];
  @Column({ type: 'varchar', length: 5 }) opensAt: string;
  @Column({ type: 'varchar', length: 5 }) closesAt: string;
  @Column({ type: 'boolean', default: true }) active: boolean;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** A worker asks to show their ID, and staff confirm when and where. Never anything about the document itself. */
@Entity('id_checks')
@Index('IDX_id_checks_status', ['status', 'wantedAt'])
@Index('UQ_id_checks_open', ['userId'], { unique: true, where: `status IN ('requested', 'booked')` })
export class IdCheck {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_id_checks' }) id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_id_checks_user' }) user: User;
  @Column({ type: 'varchar', length: 10, default: 'requested' }) status: 'requested' | 'booked' | 'checked' | 'cancelled';
  @Column({ type: TZ }) wantedAt: Date;
  /** What the worker wrote about the place, such as a neighbourhood. */
  @Column({ type: 'varchar', length: 200, default: '' }) wish: string;
  @Column({ type: 'uuid', nullable: true }) placeId: string | null;
  @ManyToOne(() => MeetingPlace, { onDelete: 'SET NULL' }) @JoinColumn({ name: 'placeId', foreignKeyConstraintName: 'FK_id_checks_place' }) wanted: MeetingPlace | null;
  /** The agreed place in words, as staff confirmed it. */
  @Column({ type: 'varchar', length: 160, default: '' }) place: string;
  @Column({ type: TZ, nullable: true }) meetAt: Date | null;
  @Column({ type: TZ, nullable: true }) bookedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) staffId: string | null;
  @ManyToOne(() => User, { onDelete: 'SET NULL' }) @JoinColumn({ name: 'staffId', foreignKeyConstraintName: 'FK_id_checks_staff' }) staff: User | null;
  @Column({ type: TZ, nullable: true }) remindedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @UpdateDateColumn({ type: TZ }) updatedAt: Date;
}

/** Work before or outside PointMe, in the worker's own words. Nobody checks it, and the page says so. */
@Entity('experiences')
export class Experience {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_experiences' }) id: string;
  @Index('IDX_experiences_user') @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_experiences_user' }) user: User;
  @Column({ type: 'varchar', length: 80 }) title: string;
  @Column({ type: 'varchar', length: 80, default: '' }) employer: string;
  @Column({ type: 'varchar', length: 7 }) fromMonth: string;
  @Column({ type: 'varchar', length: 7, nullable: true }) toMonth: string | null;
  @Column({ type: 'varchar', length: 400, default: '' }) description: string;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('certificates')
export class Certificate {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_certificates' }) id: string;
  @Index('IDX_certificates_user') @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_certificates_user' }) user: User;
  @Column({ type: 'varchar', length: 100 }) name: string;
  @Column({ type: 'varchar', length: 100 }) school: string;
  @Column({ type: 'int' }) year: number;
  /** When staff saw the paper. */
  @Column({ type: TZ, nullable: true }) checkedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** One person's word for a worker. The worker chooses whether it appears, and cannot change it. */
@Entity('endorsements')
@Unique('UQ_endorsements_pair', ['workerId', 'authorId'])
@Index('IDX_endorsements_author', ['authorId', 'createdAt'])
export class Endorsement {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_endorsements' }) id: string;
  @Column('uuid') workerId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'workerId', foreignKeyConstraintName: 'FK_endorsements_worker' }) worker: User;
  @Column('uuid') authorId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'authorId', foreignKeyConstraintName: 'FK_endorsements_author' }) author: User;
  @Column({ type: 'varchar', length: 8 }) relation: EndorseRelation;
  @Column({ type: 'varchar', length: 40, array: true }) skills: string[];
  @Column({ type: 'varchar', length: 400 }) note: string;
  /** `removed` is a decision of staff, and stays. */
  @Column({ type: 'varchar', length: 8, default: 'waiting' }) status: 'waiting' | 'shown' | 'hidden' | 'removed';
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

@Entity('endorsement_reports')
@Unique('UQ_endorsement_reports_pair', ['endorsementId', 'reporterId'])
export class EndorsementReport {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_endorsement_reports' }) id: string;
  @Column('uuid') endorsementId: string;
  @ManyToOne(() => Endorsement, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'endorsementId', foreignKeyConstraintName: 'FK_endorsement_reports_endorsement' }) endorsement: Endorsement;
  @Column('uuid') reporterId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'reporterId', foreignKeyConstraintName: 'FK_endorsement_reports_reporter' }) reporter: User;
  @Column({ type: 'varchar', length: 500 }) details: string;
  @Column({ type: TZ, nullable: true }) resolvedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** What the super admin decided about Gold. No row means the start values. */
@Entity('gold_rules')
@Check('CHK_gold_rules_one', '"id" = 1')
export class GoldRule {
  @PrimaryColumn({ type: 'int', default: 1, primaryKeyConstraintName: 'PK_gold_rules' }) id: number;
  @Column('boolean') on: boolean;
  @Column('int') price: number;
}

/** One month of Gold, paid or not. Apart from worker plans, which older releases read. */
@Entity('gold_months')
@Check('CHK_gold_months_half', '"discount" BETWEEN 0 AND 50')
@Index('IDX_gold_months_user', ['userId', 'endsAt'])
@Index('IDX_gold_months_status', ['status', 'createdAt'])
export class GoldMonth {
  /** Doubles as the MoMo X-Reference-Id. */
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_gold_months' }) id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_gold_months_user' }) user: User;
  /** The full price of that day, the discount in percent, and what the person was asked to pay. */
  @Column('int') price: number;
  @Column({ type: 'int', default: 0 }) discount: number;
  @Column('int') amount: number;
  @Column({ type: 'varchar', length: 10 }) provider: string;
  @Column({ type: 'varchar', length: 10, default: 'pending' }) status: 'pending' | 'paid' | 'failed';
  @Column({ type: TZ, nullable: true }) startsAt: Date | null;
  @Column({ type: TZ, nullable: true }) endsAt: Date | null;
  @Column({ type: TZ, nullable: true }) remindedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** What the super admin decided. No row means the start values, with the switch off. */
@Entity('invite_rules')
@Check('CHK_invite_rules_one', '"id" = 1')
export class InviteRule {
  @PrimaryColumn({ type: 'int', default: 1, primaryKeyConstraintName: 'PK_invite_rules' }) id: number;
  @Column('boolean') on: boolean;
  // Points are not given any more. The release before this one still reads these.
  @Column('int') pointsPerInvite: number;
  @Column('int') pointsForDays: number;
  @Column('int') freeDays: number;
  @Column('int') monthlyLimit: number;
  @Column({ type: 'jsonb', nullable: true }) steps: InviteStep[] | null;
}

/** Who brought whom. A person can be invited once. */
@Entity('invites')
@Unique('UQ_invites_invited', ['invitedId'])
@Index('IDX_invites_inviter', ['inviterId', 'createdAt'])
export class Invite {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_invites' }) id: string;
  @Column('uuid') inviterId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'inviterId', foreignKeyConstraintName: 'FK_invites_inviter' }) inviter: User;
  @Column('uuid') invitedId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'invitedId', foreignKeyConstraintName: 'FK_invites_invited' }) invited: User;
  @Index('IDX_invites_state') @Column({ type: 'varchar', length: 8, default: 'joined' }) state: InviteState;
  @Column({ type: 'varchar', length: 8, nullable: true }) doubt: InviteDoubt | null;
  /** With whom the first job was. */
  @Column({ type: 'uuid', nullable: true }) otherId: string | null;
  @Column({ type: TZ, nullable: true }) decidedAt: Date | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** Points are only ever added as a new row. The database refuses to change or delete one. */
@Entity('point_entries')
@Unique('UQ_point_entries_once', ['once'])
export class PointEntry {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_point_entries' }) id: string;
  @Index('IDX_point_entries_user') @Column('uuid') userId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_point_entries_user' }) user: User;
  @Column('int') points: number;
  @Column({ type: 'varchar', length: 8 }) kind: 'invite' | 'reverse' | 'days';
  /** Names the thing the row is for, so nothing can count twice. */
  @Column({ type: 'varchar', length: 60 }) once: string;
  @Column({ type: 'int', default: 0 }) days: number;
  /** Who got the days. */
  @Index('IDX_point_entries_for') @Column({ type: 'uuid', nullable: true }) forId: string | null;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
}

/** What one person thinks of PointMe itself. They can change it, so there is one row for each person. */
@Entity('app_ratings')
@Unique('UQ_app_ratings_id', ['id'])
@Check('CHK_app_ratings_stars', '"stars" BETWEEN 1 AND 5')
export class AppRating {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_app_ratings' }) userId: string;
  /** What staff pages use, so they do not carry the id of the person. */
  @Column({ type: 'uuid', generated: 'uuid' }) id: string;
  @OneToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_app_ratings_user' }) user: User;
  @Column('int') stars: number;
  @Column({ type: 'varchar', length: 500, default: '' }) comment: string;
  /** The person allows it to be public. */
  @Column({ default: false }) share: boolean;
  /** Staff chose to show it. */
  @Column({ default: false }) shown: boolean;
  @CreateDateColumn({ type: TZ }) createdAt: Date;
  @UpdateDateColumn({ type: TZ }) updatedAt: Date;
}

export const ENTITIES = [AppRating, GoldRule, GoldMonth, Password, PasswordTry, StaffDevice, InviteRule, Invite, PointEntry, Experience, Certificate, Endorsement, EndorsementReport, MeetingPlace, IdCheck, Problem, MarkRow, SupportTicket, SupportMessage, User, UserPhoto, Block, WorkerProfile, Job, Offer, Message, Review, Payment, Subscription, Report, OtpCode, GoogleCode, EmailCount, RefreshToken, PushToken, AuditLog, JobPhoto, JobVoice, FileRemoval, Alert, SavedJob, SavedWorker, ServiceWait];
