import { Navigate, useParams } from "react-router-dom";
import {
  LessonArticle,
  LessonVideo,
} from "@/components/Landing/AcademySections";
import { FreedomClosing } from "@/components/Landing/ClosingSections";
import { PageHero } from "@/components/Landing/PageHero";
import { PublicPage } from "@/components/Landing/PublicPage";
import { findLesson } from "@/components/Landing/academyLessons";

/** One academy lesson (aios.co.il/academy/<slug>): video, then article. */
export default function AcademyLesson() {
  const { slug } = useParams();
  const lesson = findLesson(slug);

  if (!lesson) {
    return <Navigate to="/academy" replace />;
  }

  return (
    <PublicPage>
      <PageHero
        kicker="האקדמיה של MiniMe"
        title={lesson.title}
        lead={lesson.summary}
      />
      <LessonVideo lesson={lesson} />
      <LessonArticle lesson={lesson} />
      <FreedomClosing />
    </PublicPage>
  );
}
