import User from '../models/User.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Quiz from '../models/Quiz.js';
import Plan from '../models/Plan.js';
import Progress from '../models/Progress.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import mongoose from 'mongoose';
import Certificate from '../models/Certificate.js';
import Role from '../models/Role.js';

// ============ ADMIN DASHBOARD ============
export const getAdminDashboard = catchAsync(async (req, res, next) => {
    // Only superadmin and admin can access
    if (!['superadmin', 'admin'].includes(req.user.role?.key)) {
        return next(new AppError('You do not have permission to access admin dashboard', 403));
    }

    // ============ USER STATISTICS ============
    const userStats = await User.aggregate([
        {
            $group: {
                _id: '$role.key',
                count: { $sum: 1 },
                active: {
                    $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
                },
                inactive: {
                    $sum: { $cond: [{ $eq: ['$isActive', false] }, 1, 0] }
                }
            }
        }
    ]);

    // ============ COURSE STATISTICS ============
    const courseStats = await Course.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalEnrollments: { $sum: '$totalEnrollments' }
            }
        }
    ]);

    // ============ ENROLLMENT STATISTICS ============
    const enrollmentStats = await Enrollment.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalRevenue: { $sum: '$amount' }
            }
        }
    ]);

    // ============ PLAN STATISTICS ============
    const planStats = await Plan.aggregate([
        {
            $match: { isActive: true }
        },
        {
            $lookup: {
                from: 'enrollments',
                localField: '_id',
                foreignField: 'plan',
                as: 'subscriptions'
            }
        },
        {
            $project: {
                name: 1,
                price: 1,
                subscribers: { $size: '$subscriptions' },
                revenue: { $multiply: ['$price', { $size: '$subscriptions' }] }
            }
        }
    ]);

    // ============ QUIZ STATISTICS ============
    const quizStats = await Quiz.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalQuestions: { $sum: { $size: '$questions' } }
            }
        }
    ]);

    // ============ MONTHLY TRENDS ============
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTrends = await Enrollment.aggregate([
        {
            $match: {
                createdAt: { $gte: sixMonthsAgo }
            }
        },
        {
            $group: {
                _id: {
                    year: { $year: '$createdAt' },
                    month: { $month: '$createdAt' }
                },
                enrollments: { $sum: 1 },
                revenue: { $sum: '$amount' }
            }
        },
        {
            $sort: { '_id.year': 1, '_id.month': 1 }
        }
    ]);

    // ============ TOP PERFORMING COURSES ============
    const topCourses = await Course.find({ status: 'published' })
        .sort({ totalEnrollments: -1 })
        .limit(5)
        .select('title thumbnail totalEnrollments price')
        .populate('instructor', 'name email');




    // ============ RECENT ACTIVITIES ============
    // ============ RECENT ACTIVITIES ============

    // 🔥 ADD THIS LINE
    const superAdminRole = await Role.findOne({ key: 'superadmin' });

    const recentActivities = await Promise.all([
        Enrollment.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .populate('user', 'name email')
            .populate('plan', 'name price')
            .lean(),

        User.find({ role: { $ne: superAdminRole?._id } }) // safe optional chaining
            .sort({ createdAt: -1 })
            .limit(5)
            .select('name email role createdAt')
            .lean(),

        Course.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .populate('createdBy', 'name')
            .select('title status createdAt')
            .lean()
    ]);

    // ============ SYSTEM HEALTH ============
    const systemHealth = {
        totalStorage: await calculateStorageUsage(),
        activeSessions: await getActiveSessions(),
        apiCalls: await getApiCallStats(),
        errorRate: await getErrorRate()
    };

    // ============ DASHBOARD RESPONSE ============
    res.status(200).json({
        status: 'success',
        data: {
            // User Overview
            users: {
                total: userStats.reduce((acc, curr) => acc + curr.count, 0),
                byRole: userStats,
                admins: userStats.find(r => r._id === 'admin')?.count || 0,
                managers: userStats.find(r => r._id === 'manager')?.count || 0,
                students: userStats.find(r => r._id === 'user')?.count || 0,
                active: userStats.reduce((acc, curr) => acc + curr.active, 0),
                inactive: userStats.reduce((acc, curr) => acc + curr.inactive, 0),
                newThisMonth: await getNewUsersThisMonth()
            },

            // Course Overview
            courses: {
                total: courseStats.reduce((acc, curr) => acc + curr.count, 0),
                published: courseStats.find(c => c._id === 'published')?.count || 0,
                draft: courseStats.find(c => c._id === 'draft')?.count || 0,
                archived: courseStats.find(c => c._id === 'archived')?.count || 0,
                totalEnrollments: courseStats.reduce((acc, curr) => acc + (curr.totalEnrollments || 0), 0)
            },

            // Enrollment & Revenue
            enrollments: {
                total: enrollmentStats.reduce((acc, curr) => acc + curr.count, 0),
                active: enrollmentStats.find(e => e._id === 'active')?.count || 0,
                expired: enrollmentStats.find(e => e._id === 'expired')?.count || 0,
                cancelled: enrollmentStats.find(e => e._id === 'cancelled')?.count || 0,
                totalRevenue: enrollmentStats.reduce((acc, curr) => acc + (curr.totalRevenue || 0), 0),
                revenueThisMonth: await getRevenueThisMonth()
            },

            // Plans
            plans: {
                total: planStats.length,
                active: await Plan.countDocuments({ isActive: true }),
                totalSubscribers: planStats.reduce((acc, curr) => acc + curr.subscribers, 0),
                totalRevenue: planStats.reduce((acc, curr) => acc + curr.revenue, 0),
                popularPlan: planStats.sort((a, b) => b.subscribers - a.subscribers)[0] || null,
                plans: planStats
            },

            // Quizzes
            quizzes: {
                total: quizStats.reduce((acc, curr) => acc + curr.count, 0),
                published: quizStats.find(q => q._id === 'published')?.count || 0,
                draft: quizStats.find(q => q._id === 'draft')?.count || 0,
                totalQuestions: quizStats.reduce((acc, curr) => acc + (curr.totalQuestions || 0), 0)
            },

            // Analytics
            trends: {
                monthly: monthlyTrends,
                growth: calculateGrowth(monthlyTrends)
            },

            // Performance
            topCourses,
            recentActivities: {
                enrollments: recentActivities[0],
                users: recentActivities[1],
                courses: recentActivities[2]
            },

            // System
            systemHealth,
            timestamp: new Date().toISOString()
        }
    });
});

// ============ INSTRUCTOR DASHBOARD ============
export const getInstructorDashboard = catchAsync(async (req, res, next) => {
    // Check if user is instructor or admin
    if (!['instructor', 'admin', 'superadmin'].includes(req.user.role?.key)) {
        return next(new AppError('You do not have permission to access instructor dashboard', 403));
    }

    const instructorId = req.user._id;

    // ============ INSTRUCTOR COURSES ============
    const courses = await Course.find({ createdBy: instructorId })
        .select('title thumbnail status totalEnrollments createdAt')
        .lean();

    const courseIds = courses.map(c => c._id);

    // ============ ENROLLMENT STATS FOR INSTRUCTOR COURSES ============
    const enrollmentStats = await Enrollment.aggregate([
        {
            $match: {
                course: { $in: courseIds }
            }
        },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                revenue: { $sum: '$amount' }
            }
        }
    ]);

    // ============ STUDENT PROGRESS STATS ============
    const progressStats = await Progress.aggregate([
        {
            $match: {
                course: { $in: courseIds }
            }
        },
        {
            $group: {
                _id: '$course',
                totalStudents: { $sum: 1 },
                completedStudents: {
                    $sum: { $cond: [{ $eq: ['$isCompleted', true] }, 1, 0] }
                },
                averageProgress: { $avg: '$progress' }
            }
        }
    ]);

    // ============ QUIZ PERFORMANCE ============
    const quizzes = await Quiz.find({
        createdBy: instructorId,
        course: { $in: courseIds }
    })
        .select('title passingMarks')
        .lean();

    const quizPerformance = await Promise.all(
        quizzes.map(async (quiz) => {
            const attempts = await Progress.aggregate([
                {
                    $unwind: '$quizAttempts'
                },
                {
                    $match: {
                        'quizAttempts.quizId': quiz._id
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalAttempts: { $sum: 1 },
                        averageScore: { $avg: '$quizAttempts.score' },
                        passRate: {
                            $avg: { $cond: [{ $eq: ['$quizAttempts.passed', true] }, 1, 0] }
                        }
                    }
                }
            ]);

            return {
                ...quiz,
                performance: attempts[0] || {
                    totalAttempts: 0,
                    averageScore: 0,
                    passRate: 0
                }
            };
        })
    );

    // ============ COURSE PERFORMANCE ============
    const coursePerformance = await Promise.all(
        courses.map(async (course) => {
            const progress = progressStats.find(p => p._id.toString() === course._id.toString());

            const recentEnrollments = await Enrollment.find({ course: course._id })
                .sort({ createdAt: -1 })
                .limit(5)
                .populate('user', 'name email')
                .lean();

            return {
                ...course,
                totalStudents: progress?.totalStudents || 0,
                completedStudents: progress?.completedStudents || 0,
                completionRate: progress ? (progress.completedStudents / progress.totalStudents) * 100 : 0,
                averageProgress: progress?.averageProgress || 0,
                recentEnrollments
            };
        })
    );

    // ============ WEEKLY TRENDS ============
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);

    const weeklyEnrollments = await Enrollment.aggregate([
        {
            $match: {
                course: { $in: courseIds },
                createdAt: { $gte: last30Days }
            }
        },
        {
            $group: {
                _id: {
                    day: { $dayOfWeek: '$createdAt' },
                    date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
                },
                count: { $sum: 1 }
            }
        },
        {
            $sort: { '_id.date': 1 }
        }
    ]);

    // ============ INSTRUCTOR EARNINGS ============
    const earnings = await Enrollment.aggregate([
        {
            $match: {
                course: { $in: courseIds },
                status: 'active'
            }
        },
        {
            $group: {
                _id: null,
                totalEarnings: { $sum: '$amount' },
                monthlyEarnings: {
                    $sum: {
                        $cond: [
                            { $gte: ['$createdAt', new Date(new Date().setDate(1))] },
                            '$amount',
                            0
                        ]
                    }
                },
                pendingPayouts: { $sum: '$amount' } // You can modify this based on your payout logic
            }
        }
    ]);

    // ============ DASHBOARD RESPONSE ============
    res.status(200).json({
        status: 'success',
        data: {
            // Overview
            overview: {
                totalCourses: courses.length,
                publishedCourses: courses.filter(c => c.status === 'published').length,
                draftCourses: courses.filter(c => c.status === 'draft').length,
                totalStudents: progressStats.reduce((acc, curr) => acc + curr.totalStudents, 0),
                activeEnrollments: enrollmentStats.find(e => e._id === 'active')?.count || 0,
                completionRate: calculateOverallCompletionRate(progressStats)
            },

            // Course Performance
            courses: coursePerformance,

            // Quiz Performance
            quizzes: quizPerformance,

            // Student Progress
            studentProgress: {
                overall: progressStats,
                averageProgress: progressStats.reduce((acc, curr) => acc + curr.averageProgress, 0) / progressStats.length || 0,
                totalCompleted: progressStats.reduce((acc, curr) => acc + curr.completedStudents, 0)
            },

            // Earnings
            earnings: {
                total: earnings[0]?.totalEarnings || 0,
                monthly: earnings[0]?.monthlyEarnings || 0,
                pendingPayouts: earnings[0]?.pendingPayouts || 0,
                currency: 'USD'
            },

            // Analytics
            trends: {
                weekly: weeklyEnrollments,
                growth: calculateWeeklyGrowth(weeklyEnrollments)
            },

            // Recent Activity
            recentActivity: {
                enrollments: await getRecentEnrollmentsForInstructor(courseIds),
                quizSubmissions: await getRecentQuizSubmissionsForInstructor(courseIds)
            },

            timestamp: new Date().toISOString()
        }
    });
});

// ============ STUDENT DASHBOARD ============
export const getStudentDashboard = catchAsync(async (req, res, next) => {
    const studentId = req.user._id;

    // ============ ENROLLED COURSES ============
    const enrollments = await Enrollment.find({
        user: studentId,
        status: 'active'
    })
        .populate({
            path: 'plan',
            select: 'name duration features'
        })
        .populate({
            path: 'accessedCourses.course',
            select: 'title thumbnail description level'
        })
        .lean();

    // ============ COURSE PROGRESS ============
    const enrolledCourseIds = enrollments.flatMap(e =>
        e.accessedCourses?.map(ac => ac.course?._id).filter(Boolean) || []
    );

    const progress = await Progress.find({
        user: studentId,
        course: { $in: enrolledCourseIds }
    }).lean();

    // ============ COMPLETED COURSES ============
    const completedCourses = progress.filter(p => p.isCompleted === true);

    // ============ ACTIVE PLANS ============
    const activePlans = await User.findById(studentId)
        .select('purchasedPlans')
        .populate('purchasedPlans.plan')
        .lean();

    // ============ UPCOMING DEADLINES ============
    const upcomingDeadlines = [];

    // Check for expiring plans
    activePlans?.purchasedPlans?.forEach(plan => {
        const expiryDate = new Date(plan.expiryDate);
        const today = new Date();
        const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry > 0 && daysUntilExpiry <= 7) {
            upcomingDeadlines.push({
                type: 'plan_expiry',
                title: `${plan.plan?.name} Plan Expiring`,
                date: plan.expiryDate,
                daysLeft: daysUntilExpiry,
                priority: daysUntilExpiry <= 3 ? 'high' : 'medium'
            });
        }
    });

    // ============ COURSE COMPLETION STATUS ============
    const courseProgress = await Promise.all(
        enrollments.map(async (enrollment) => {
            const accessedCourses = enrollment.accessedCourses || [];

            const coursesWithProgress = await Promise.all(
                accessedCourses.map(async (ac) => {
                    if (!ac.course) return null;

                    const courseProgress = progress.find(
                        p => p.course?.toString() === ac.course._id.toString()
                    );

                    const totalLessons = await getTotalLessonsInCourse(ac.course._id);
                    const completedLessons = courseProgress?.completedLessons?.length || 0;

                    return {
                        course: ac.course,
                        enrolledAt: ac.accessedAt,
                        progress: courseProgress?.progress || 0,
                        completedLessons,
                        totalLessons,
                        isCompleted: courseProgress?.isCompleted || false,
                        completedAt: courseProgress?.completedAt,
                        lastAccessed: courseProgress?.updatedAt
                    };
                })
            );

            return {
                plan: enrollment.plan,
                enrolledAt: enrollment.createdAt,
                expiryDate: enrollment.expiryDate,
                courses: coursesWithProgress.filter(Boolean)
            };
        })
    );

    // ============ QUIZ PERFORMANCE ============
    const quizAttempts = await Progress.aggregate([
        {
            $match: {
                user: new mongoose.Types.ObjectId(studentId),
                'quizAttempts.0': { $exists: true }
            }
        },
        {
            $unwind: '$quizAttempts'
        },
        {
            $lookup: {
                from: 'quizzes',
                localField: 'quizAttempts.quizId',
                foreignField: '_id',
                as: 'quiz'
            }
        },
        {
            $unwind: '$quiz'
        },
        {
            $project: {
                quizTitle: '$quiz.title',
                course: '$quiz.course',
                score: '$quizAttempts.score',
                passed: '$quizAttempts.passed',
                attemptedAt: '$quizAttempts.attemptedAt'
            }
        },
        {
            $sort: { attemptedAt: -1 }
        },
        {
            $limit: 10
        }
    ]);

    // ============ CERTIFICATES ============
    const certificates = await Certificate?.find({ user: studentId })
        .populate('course', 'title')
        .sort({ issuedAt: -1 })
        .lean() || [];

    // ============ LEARNING STATISTICS ============
    const learningStats = {
        totalEnrolledCourses: enrolledCourseIds.length,
        completedCourses: completedCourses.length,
        // inProgressCourses: enrolledCourseIds.length - completedCourses.length,
        completionRate: enrolledCourseIds.length > 0
            ? (completedCourses.length / enrolledCourseIds.length) * 100
            : 0,
        totalQuizzesTaken: quizAttempts.length,
        averageQuizScore: calculateAverageQuizScore(quizAttempts),
        totalCertificatesEarned: certificates.length,
        totalTimeSpent: calculateTotalTimeSpent(progress),
        streakDays: await calculateStreakDays(studentId),
        lastActive: req.user.lastActive
    };

    // ============ RECOMMENDED COURSES ============
    const recommendedCourses = await getRecommendedCourses(studentId, enrolledCourseIds);

    // ============ DASHBOARD RESPONSE ============
    res.status(200).json({
        status: 'success',
        data: {
            // ========== USER PROFILE ==========
            profile: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                avatar: req.user.profileImage,
                memberSince: req.user.createdAt,
                isEmailVerified: req.user.isEmailVerified || false
            },

            // ========== OVERVIEW ==========
            overview: {
                ...learningStats,
                // inProgressCourses,
                activePlans: activePlans?.purchasedPlans?.filter(p => p.status === 'active').length || 0,
                totalSpent: calculateTotalSpent(activePlans)
            },

            // ========== COURSE PROGRESS ==========
            enrollments: courseProgress,

            // ========== QUIZ PERFORMANCE ==========
            quizPerformance: {
                attempts: quizAttempts,
                averageScore: learningStats.averageQuizScore,
                totalAttempts: quizAttempts.length
            },

            // ========== CERTIFICATES ==========
            certificates: certificates || [],

            // ========== UPCOMING DEADLINES ==========
            upcomingDeadlines: upcomingDeadlines || [],

            // ========== RECOMMENDATIONS ==========
            recommendedCourses: recommendedCourses || [],

            // ========== RECENT ACTIVITY ==========
            recentActivity: {
                // lastAccessedCourses: recentAccessedCourses,
                recentQuizAttempts: quizAttempts.slice(0, 5),
                earnedCertificates: certificates.slice(0, 3)
            },

            // ========== LEARNING PATH ==========
            // learningPath: learningPathData,

            timestamp: new Date().toISOString()
        }
    });
});

// ============ HELPER FUNCTIONS ============

async function getNewUsersThisMonth() {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    return await User.countDocuments({
        createdAt: { $gte: startOfMonth }
    });
}

async function getRevenueThisMonth() {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await Enrollment.aggregate([
        {
            $match: {
                createdAt: { $gte: startOfMonth }
            }
        },
        {
            $group: {
                _id: null,
                total: { $sum: '$amount' }
            }
        }
    ]);

    return result[0]?.total || 0;
}

function calculateGrowth(trends) {
    if (trends.length < 2) return 0;

    const current = trends[trends.length - 1]?.revenue || 0;
    const previous = trends[trends.length - 2]?.revenue || 0;

    if (previous === 0) return 100;
    return ((current - previous) / previous) * 100;
}

function calculateOverallCompletionRate(progressStats) {
    if (!progressStats.length) return 0;

    const totalStudents = progressStats.reduce((acc, curr) => acc + curr.totalStudents, 0);
    const completedStudents = progressStats.reduce((acc, curr) => acc + curr.completedStudents, 0);

    return totalStudents > 0 ? (completedStudents / totalStudents) * 100 : 0;
}

function calculateWeeklyGrowth(weeklyEnrollments) {
    if (weeklyEnrollments.length < 2) return 0;

    const current = weeklyEnrollments[weeklyEnrollments.length - 1]?.count || 0;
    const previous = weeklyEnrollments[weeklyEnrollments.length - 2]?.count || 0;

    return previous > 0 ? ((current - previous) / previous) * 100 : 0;
}

async function getRecentEnrollmentsForInstructor(courseIds) {
    return await Enrollment.find({ course: { $in: courseIds } })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('user', 'name email')
        .populate('course', 'title')
        .lean();
}

async function getRecentQuizSubmissionsForInstructor(courseIds) {
    const quizzes = await Quiz.find({ course: { $in: courseIds } }).select('_id');
    const quizIds = quizzes.map(q => q._id);

    return await Progress.aggregate([
        {
            $unwind: '$quizAttempts'
        },
        {
            $match: {
                'quizAttempts.quizId': { $in: quizIds }
            }
        },
        {
            $lookup: {
                from: 'users',
                localField: 'user',
                foreignField: '_id',
                as: 'user'
            }
        },
        {
            $lookup: {
                from: 'quizzes',
                localField: 'quizAttempts.quizId',
                foreignField: '_id',
                as: 'quiz'
            }
        },
        {
            $sort: { 'quizAttempts.attemptedAt': -1 }
        },
        {
            $limit: 10
        },
        {
            $project: {
                user: { $arrayElemAt: ['$user', 0] },
                quiz: { $arrayElemAt: ['$quiz', 0] },
                score: '$quizAttempts.score',
                passed: '$quizAttempts.passed',
                attemptedAt: '$quizAttempts.attemptedAt'
            }
        }
    ]);
}

async function getTotalLessonsInCourse(courseId) {
    const course = await Course.findById(courseId).select('modules');
    if (!course) return 0;

    return course.modules.reduce((total, module) => total + module.lessons.length, 0);
}

function calculateAverageQuizScore(quizAttempts) {
    if (!quizAttempts.length) return 0;

    const totalScore = quizAttempts.reduce((acc, curr) => acc + curr.score, 0);
    return totalScore / quizAttempts.length;
}

function calculateTotalTimeSpent(progress) {
    // This would depend on how you track time spent
    // For now, return a placeholder
    return 0;
}

async function calculateStreakDays(userId) {
    // Implement streak logic based on daily activity
    // This is a placeholder
    return 0;
}

async function getRecommendedCourses(userId, enrolledCourseIds) {
    // Implement recommendation engine
    // This could be based on user's interests, popular courses, etc.
    return await Course.find({
        _id: { $nin: enrolledCourseIds },
        status: 'published'
    })
        .sort({ totalEnrollments: -1 })
        .limit(6)
        .select('title thumbnail description level totalEnrollments averageRating price')
        .lean();
}

async function getRecentlyAccessedCourses(userId) {
    return await Progress.find({ user: userId })
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate('course', 'title thumbnail')
        .select('course progress updatedAt')
        .lean();
}

async function generateLearningPath(userId, completedCourses) {
    // Generate personalized learning path
    // This is a placeholder - implement based on your requirements
    return {
        nextCourse: null,
        suggestedCourses: [],
        milestones: []
    };
}

function calculateTotalSpent(activePlans) {
    if (!activePlans?.purchasedPlans) return 0;

    return activePlans.purchasedPlans
        .filter(p => p.status === 'active')
        .reduce((total, plan) => total + (plan.plan?.price || 0), 0);
}

async function calculateStorageUsage() {
    // Implement storage calculation
    return '2.5 GB / 10 GB';
}

async function getActiveSessions() {
    // Implement active sessions count
    return 42;
}

async function getApiCallStats() {
    // Implement API call statistics
    return {
        today: 12453,
        average: 10234,
        peak: 15678
    };
}

async function getErrorRate() {
    // Implement error rate calculation
    return '0.5%';
}