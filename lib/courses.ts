import corpus from "@/data/corpus.json";
import searchIndex from "@/data/index.json";
import type { Course, SearchIndex } from "./types";

export const COURSES: Course[] = corpus.courses;

export const INDEX = searchIndex as SearchIndex;

export function courseById(id: string): Course | undefined {
  return COURSES.find((course) => course.id === id);
}
