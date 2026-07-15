import { TutorChat } from "@/components/tutor-chat";
import { COURSES } from "@/lib/courses";

export default function Page() {
  return <TutorChat courses={COURSES} />;
}
