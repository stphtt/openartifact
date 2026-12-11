export type Visibility = 'private' | 'public' | 'password';
export type Dir = {
	id: string;
	name: string;
	parent_id: string | null;
	created_at: string;
	artifact_count: number;
	content_updated_at: string | null;
	is_home: boolean;
};
