import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';

interface UnlockedCourseResponse {
  adultCourseId: number;
  isUnlocked: boolean;
  unlockedAt: string;
}

interface Milestone {
  id: string;
  topic?: string;
  title?: string;
  objective?: string;
  description?: string;
  [key: string]: any;
}

interface Course {
  id: string;
  title: string;
  description?: string;
  milestones: Milestone[];
  [key: string]: any;
}

const ActiveCourses = () => {
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchActiveCourse = async () => {
      setLoading(true);
      setError(null);

      try {
        // Step 1: Fetch unlocked course info
        const unlockedRes = await apiFetch('api/courses/get-unlocked-course');

        if (!unlockedRes.ok) {
          throw new Error(`Failed to fetch unlocked course: ${unlockedRes.status}`);
        }

        const unlockedData: UnlockedCourseResponse = await unlockedRes.json();
        console.log('[ActiveCourses] Unlocked course response:', unlockedData);

        if (!unlockedData?.adultCourseId) {
          setError('No active course found. Please purchase a course first.');
          setCourse(null);
          setLoading(false);
          return;
        }

        // Step 2: Fetch full course details
        const courseId = unlockedData.adultCourseId;
        const courseRes = await apiFetch(`api/courses/${courseId}`);

        if (!courseRes.ok) {
          throw new Error(`Failed to fetch course details: ${courseRes.status}`);
        }

        const courseData = await courseRes.json();
        console.log('[ActiveCourses] Course data:', courseData);

        // Step 3: Fetch milestones for this course
        let milestones: Milestone[] = [];
        const milestoneCandidates = [
          `api/courses/${courseId}/milestones`,
          `api/milestones?courseId=${courseId}`,
        ];

        for (const url of milestoneCandidates) {
          try {
            console.log('[ActiveCourses] Fetching milestones from:', url);
            const res = await apiFetch(url);
            if (!res.ok) continue;

            const json = await res.json();
            if (!json) continue;

            // Handle different response formats
            if (Array.isArray(json)) {
              milestones = json.map((m: any, i: number) => ({
                id: String(m.id ?? m.milestoneId ?? m._id ?? i),
                topic: m.title || m.topic || m.name || m.objective || String(m.week ?? i),
                ...m,
              }));
            } else if (Array.isArray(json.milestones)) {
              milestones = json.milestones.map((m: any, i: number) => ({
                id: String(m.id ?? m.milestoneId ?? m._id ?? i),
                topic: m.title || m.topic || m.name || m.objective || String(m.week ?? i),
                ...m,
              }));
            } else if (Array.isArray(json.data)) {
              milestones = json.data.map((m: any, i: number) => ({
                id: String(m.id ?? m.milestoneId ?? m._id ?? i),
                topic: m.title || m.topic || m.name || m.objective || String(m.week ?? i),
                ...m,
              }));
            }

            if (milestones.length > 0) break;
          } catch (err) {
            console.debug('[ActiveCourses] Milestone fetch failed for', url, err);
            continue;
          }
        }

        console.log('[ActiveCourses] Loaded milestones:', milestones);

        // Step 4: Combine course and milestones
        const enrichedCourse: Course = {
          id: String(courseId),
          title: courseData.title || courseData.name || 'Course',
          description: courseData.description,
          milestones: milestones.length > 0 ? milestones : [],
          ...courseData,
        };

        setCourse(enrichedCourse);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        console.error('[ActiveCourses] Error:', errorMsg);
        setError(errorMsg);
        setCourse(null);
      } finally {
        setLoading(false);
      }
    };

    fetchActiveCourse();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-logo-teal" />
          <p className="text-sm text-foreground/60">Loading your active course...</p>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="outline"
            onClick={() => navigate('/train-your-twin-app')}
            className="mb-6"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>

          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="flex flex-col items-center justify-center min-h-[300px] gap-4 text-center">
              <AlertCircle className="h-12 w-12 text-destructive" />
              <div>
                <h2 className="text-lg font-semibold text-foreground mb-2">Error</h2>
                <p className="text-sm text-foreground/60 mb-4">
                  {error || 'You don\'t have any active courses yet.'}
                </p>
                <Button onClick={() => navigate('/train-your-twin-app/courses')}>
                  Browse Courses
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 bg-background">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/train-your-twin-app')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
              {course.title}
            </h1>
            <p className="text-sm text-foreground/60">Your active learning path</p>
          </div>
        </div>

        {/* Description */}
        {course.description && (
          <Card className="mb-6">
            <CardContent className="pt-6">
              <p className="text-sm text-foreground/80 leading-relaxed">{course.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Milestones */}
        {course.milestones && course.milestones.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Milestones ({course.milestones.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {course.milestones.map((milestone, idx) => (
                  <button
                    key={milestone.id || idx}
                    onClick={() => navigate(`/train-your-twin-app/active-courses/${course.id}/milestone/${milestone.id}`)}
                    className="w-full text-left p-4 border border-border rounded-lg hover:border-logo-teal hover:bg-muted/50 transition-all cursor-pointer group"
                  >
                    <h4 className="font-semibold text-sm text-foreground group-hover:text-logo-teal transition-colors mb-1">
                      {milestone.topic || milestone.title || `Milestone ${idx + 1}`}
                    </h4>
                    {(milestone.objective || milestone.description) && (
                      <p className="text-sm text-foreground/70 line-clamp-2">
                        {milestone.objective || milestone.description}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center min-h-[300px] gap-3 text-center">
              <p className="text-sm text-foreground/60">No milestones available yet</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ActiveCourses;
