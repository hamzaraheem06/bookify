export type DraftChapter = {
  key: string;
  title: string;
  content: string;
  included: boolean;
};

let nextKey = 0;
export const newKey = () => `draft-${Date.now()}-${nextKey++}`;

export const toDraft = (chapters: { title: string; content: string; included: boolean }[]) =>
  chapters.map((chapter) => ({
    key: newKey(),
    title: chapter.title,
    content: chapter.content,
    included: chapter.included,
  }));
