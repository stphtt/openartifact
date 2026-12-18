import type { Dir, Visibility } from '../lib/types';

export type { Dir, Visibility };

export type User = { id: number; username: string; is_admin: boolean };
export type SharedKeyRef = { id: string; name: string };
export type ArtifactRow = {
	id: string;
	title: string;
	visibility: Visibility;
	revision: number;
	content_updated_at: string;
	size: number;
	files: number;
	shared_key: SharedKeyRef | null;
};
export type RecentArtifact = ArtifactRow & { dir_id: string; dir_name: string };
export type ArchivedArtifact = ArtifactRow & {
	archived_at: string;
	archive_id: string;
	restore_dir_id: string;
	restore_dir_name: string;
	original_dir_missing: boolean;
};
export type Artifact = ArtifactRow & { dir_id: string; created_at: string; url: string; preview_url: string };
export type DirDetail = { dir: Dir; ancestors: Dir[]; children: Dir[]; artifacts: ArtifactRow[] };
export type StatsFile = { path: string; r2_key: string; size: number; content_type: string };
export type DirStats = {
	dir: { id: string; name: string; parent_id: string | null; created_at: string };
	storage: { r2_key_prefix: string; key_pattern: string; d1_table: string };
	total_bytes: number;
	artifacts: { id: string; title: string; size: number; revision: number; files: StatsFile[] }[];
};
export type UserRow = User & { created_at: string; token_count: number };
export type TokenRow = { id: number; name: string | null; created_at: string };
export type SharedKey = { id: string; name: string; created_at: string; updated_at: string; artifact_count: number };
export type KeyArtifact = { id: string; title: string; dir_id: string; archived?: true };
export type ArtifactPatch =
	| { title: string }
	| { dir_id: string }
	| { visibility: 'private' | 'public' }
	| { visibility: 'password'; password: string }
	| { visibility: 'password'; shared_key_id: string };
