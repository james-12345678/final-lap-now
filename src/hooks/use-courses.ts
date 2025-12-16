import { useState, useEffect } from 'react';
import { apiFetch, apiFetchWithTimeout } from '@/lib/api';

export interface UnlockedCourse {
  adultCourseId: number;
  courseTitle: string;
  isUnlocked: boolean;
  unlockedAt: string | null;
}

export interface CourseWithUnlock {
  id: string | number;
  adultCourseId: number;
  title: string;
  courseTitle?: string;
  description?: string;
  faculty?: string;
  level?: string;
  duration?: string;
  rating?: number;
  progress?: number;
  price?: number;
  university?: string;
  isUnlocked: boolean;
  unlockedAt?: string | null;
  [key: string]: any;
}

interface UseCourseReturn {
  courses: CourseWithUnlock[];
  loading: boolean;
  error: string | null;
  getCourseById: (id: string | number) => CourseWithUnlock | undefined;
}

const COURSES_CACHE_TTL = 1000 * 60 * 10; // 10 minutes
const courseCacheRef = {
  data: null as CourseWithUnlock[] | null,
  timestamp: 0,
  unlockedMap: new Map<number, UnlockedCourse>()
};

// Expose cache clearing on window for payment success callbacks
if (typeof window !== 'undefined') {
  (window as any).__clearCoursesCache = () => {
    courseCacheRef.data = null;
    courseCacheRef.timestamp = 0;
    courseCacheRef.unlockedMap.clear();
    console.log('[useCourses] Cache cleared - courses will be refetched on next load');
  };
}

export const useCourses = (): UseCourseReturn => {
  const [courses, setCourses] = useState<CourseWithUnlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadCourses = async () => {
      const now = Date.now();

      // Check cache first
      // Cache is cleared when timestamp is set to 0 (e.g., after successful payment)
      if (courseCacheRef.data && courseCacheRef.timestamp > 0 && now - courseCacheRef.timestamp < COURSES_CACHE_TTL) {
        if (mounted) {
          setCourses(courseCacheRef.data);
          console.debug('[useCourses] Using cached courses (age:', Math.round((now - courseCacheRef.timestamp) / 1000), 'seconds)');
        }
        return;
      }

      console.debug('[useCourses] Cache miss or expired, fetching fresh courses', {
        hasCache: !!courseCacheRef.data,
        timestamp: courseCacheRef.timestamp,
        isExpired: courseCacheRef.timestamp > 0 ? (now - courseCacheRef.timestamp >= COURSES_CACHE_TTL) : 'never loaded',
      });

      setLoading(true);
      setError(null);

      try {
        // Fetch all courses
        const coursesRes = await (
          typeof apiFetchWithTimeout === 'function'
            ? apiFetchWithTimeout('api/courses', {}, 15000)
            : apiFetch('api/courses')
        );

        if (!coursesRes?.ok) {
          throw new Error('Failed to fetch courses');
        }

        const coursesData = await coursesRes.json();
        if (!Array.isArray(coursesData)) {
          throw new Error('Invalid courses data format');
        }

        // Unlock status is now fetched separately in Active Courses page
        // All courses shown here are treated as locked by default
        let unlockedMap = new Map<number, UnlockedCourse>();
        courseCacheRef.unlockedMap = unlockedMap;

        console.debug('[useCourses] Fetched courses and unlock status', {
          coursesCount: coursesData.length,
          unlockedCount: unlockedMap.size,
          firstCourseFields: coursesData[0] ? Object.keys(coursesData[0]) : [],
          firstCourseData: coursesData[0],
          unlockedMap: Array.from(unlockedMap.entries()).map(([id, course]) => ({
            adultCourseId: id,
            courseTitle: course.courseTitle,
            isUnlocked: course.isUnlocked,
          })),
        });

        // Merge course data - all courses are treated as locked by default
        // Unlock status is now handled separately in the Active Courses page via /api/courses/get-unlocked-course
        const merged: CourseWithUnlock[] = coursesData.map((course: any, idx: number) => {
          const adultCourseId = course.adultCourseId || course.courseId || (idx + 1);

          return {
            id: course.id || `remote-${idx}`,
            adultCourseId: Number(adultCourseId),
            title: course.title || course.courseName || course.name || `Course ${idx + 1}`,
            courseTitle: course.courseTitle,
            description: course.description || '',
            faculty: course.faculty || course.category || course.department || 'Professional Studies',
            level: course.level || 'Intermediate',
            duration: course.duration || 'Self-paced',
            rating: Number(course.rating ?? 4.5),
            progress: course.progress ? Number(course.progress) : 0,
            price: course.price !== undefined ? Number(course.price) : 1,
            university: course.university || course.institution || 'Anansi Skilling Platform',
            isUnlocked: false,
            unlockedAt: undefined,
            ...course,
          };
        });

        // Cache the result
        courseCacheRef.data = merged;
        courseCacheRef.timestamp = now;

        console.debug('[useCourses] Loaded courses:', {
          total: merged.length,
          courses: merged.map(c => ({
            id: c.id,
            adultCourseId: c.adultCourseId,
            title: c.title,
            price: c.price,
          })),
        });

        if (mounted) {
          setCourses(merged);
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        console.error('[useCourses] Error:', errorMsg);
        if (mounted) {
          setError(errorMsg);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadCourses();

    return () => {
      mounted = false;
    };
  }, []);

  const getCourseById = (id: string | number): CourseWithUnlock | undefined => {
    const numId = Number(id);
    return courses.find(
      course =>
        String(course.id) === String(id) ||
        String(course.adultCourseId) === String(id) ||
        course.adultCourseId === numId
    );
  };

  return {
    courses,
    loading,
    error,
    getCourseById,
  };
};
