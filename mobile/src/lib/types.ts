export type Status = 'draft' | 'scheduled' | 'published' | 'failed';

export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
}

export interface Business {
  name: string;
  category: string;
  services: string[];
  location: string;
  keywords: string[];
}

export interface Content {
  id: string;
  status: Status;
  category: string;
  style: string;
  topic: string;
  title: string;
  description: string;
  callToAction: string;
  hashtags: string[];
  imagePrompt: string;
  imagePath: string | null;
  imageMatchesText: boolean;
  createdAt: string;
}

export interface Post {
  id: string;
  contentId: string;
  seriesId: string;
  title: string;
  status: Exclude<Status, 'draft'>;
  runAt: string;
  attempts: number;
  nextAttemptAt: string;
  publishedAt: string | null;
  lastError: string | null;
}

export interface Activity {
  id: string;
  type: 'created' | 'edited' | 'image' | 'scheduled' | 'cancelled' | 'published' | 'retrying' | 'failed';
  title: string;
  message: string;
  at: string;
}

export interface Dashboard {
  counts: Record<Status, number>;
  upcoming: Post[];
  activity: Activity[];
}
