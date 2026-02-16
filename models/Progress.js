import mongoose from 'mongoose';

const progressSchema = new mongoose.Schema({
    // ============ USER & COURSE ============
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User is required'],
        index: true
    },

    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: [true, 'Course is required'],
        index: true
    },

    // ============ LESSON PROGRESS ============
    completedLessons: [{
        moduleId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },
        lessonId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },
        moduleIndex: {
            type: Number,
            required: true
        },
        lessonIndex: {
            type: Number,
            required: true
        },
        lessonTitle: {
            type: String,
            required: true
        },
        completedAt: {
            type: Date,
            default: Date.now
        },
        timeSpent: {
            type: Number, // in seconds
            default: 0
        },
        watchPercentage: {
            type: Number, // for videos
            min: 0,
            max: 100,
            default: 0
        },
        attempts: {
            type: Number,
            default: 1
        }
    }],

    // ============ QUIZ ATTEMPTS ============
    quizAttempts: [{
        quizId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Quiz',
            required: true
        },
        quizTitle: {
            type: String,
            required: true
        },
        attemptNumber: {
            type: Number,
            required: true
        },
        score: {
            type: Number,
            required: true,
            min: 0
        },
        totalMarks: {
            type: Number,
            required: true
        },
        percentage: {
            type: Number,
            min: 0,
            max: 100
        },
        passed: {
            type: Boolean,
            default: false
        },
        answers: [{
            questionId: {
                type: mongoose.Schema.Types.ObjectId
            },
            selectedOption: Number,
            isCorrect: Boolean,
            marksObtained: Number,
            timeTaken: Number // in seconds
        }],
        timeTaken: {
            type: Number, // total time taken in seconds
            default: 0
        },
        attemptedAt: {
            type: Date,
            default: Date.now
        },
        feedback: String
    }],

    // ============ ASSIGNMENT SUBMISSIONS ============
    assignmentSubmissions: [{
        assignmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Assignment'
        },
        title: String,
        submissionUrl: String,
        fileUrl: String,
        submittedAt: {
            type: Date,
            default: Date.now
        },
        grade: {
            type: Number,
            min: 0,
            max: 100
        },
        feedback: String,
        gradedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        gradedAt: Date,
        status: {
            type: String,
            enum: ['submitted', 'graded', 'late'],
            default: 'submitted'
        }
    }],

    // ============ OVERALL PROGRESS ============
    progress: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
        index: true
    },

    isCompleted: {
        type: Boolean,
        default: false,
        index: true
    },

    completedAt: Date,

    // ============ TIME TRACKING ============
    timeTracking: {
        totalTimeSpent: {
            type: Number, // in seconds
            default: 0
        },
        lastAccessed: {
            type: Date,
            default: Date.now
        },
        firstAccessed: {
            type: Date,
            default: Date.now
        },
        dailyActivity: [{
            date: Date,
            timeSpent: Number, // in seconds
            lessonsCompleted: Number,
            quizzesTaken: Number
        }]
    },

    // ============ ENGAGEMENT METRICS ============
    engagement: {
        lastLessonId: {
            type: mongoose.Schema.Types.ObjectId
        },
        lastModuleId: {
            type: mongoose.Schema.Types.ObjectId
        },
        bookmarks: [{
            lessonId: {
                type: mongoose.Schema.Types.ObjectId
            },
            timestamp: Number, // for videos
            note: String,
            createdAt: {
                type: Date,
                default: Date.now
            }
        }],
        notes: [{
            lessonId: {
                type: mongoose.Schema.Types.ObjectId
            },
            content: String,
            timestamp: Number, // for videos
            createdAt: Date,
            updatedAt: Date
        }],
        ratings: [{
            lessonId: {
                type: mongoose.Schema.Types.ObjectId
            },
            rating: {
                type: Number,
                min: 1,
                max: 5
            },
            feedback: String,
            createdAt: Date
        }]
    },

    // ============ CERTIFICATE ============
    certificate: {
        issued: {
            type: Boolean,
            default: false
        },
        certificateId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Certificate'
        },
        issuedAt: Date,
        url: String
    },

    // ============ MILESTONES ============
    milestones: [{
        type: {
            type: String,
            enum: ['lesson_complete', 'quiz_pass', 'course_half', 'course_complete', 'streak_7days', 'streak_30days']
        },
        title: String,
        description: String,
        achievedAt: {
            type: Date,
            default: Date.now
        },
        reward: String
    }],

    // ============ METADATA ============
    metadata: {
        deviceInfo: String,
        browserInfo: String,
        ipAddress: String,
        lastSync: Date
    }

}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// ============ INDEXES ============
progressSchema.index({ user: 1, course: 1 }, { unique: true });
progressSchema.index({ user: 1, isCompleted: 1 });
progressSchema.index({ course: 1, progress: -1 });
progressSchema.index({ 'quizAttempts.quizId': 1, user: 1 });

// ============ VIRTUALS ============
progressSchema.virtual('completionPercentage').get(function () {
    return this.progress;
});

progressSchema.virtual('daysEnrolled').get(function () {
    const now = new Date();
    const diffTime = Math.abs(now - this.createdAt);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
});

progressSchema.virtual('averageQuizScore').get(function () {
    if (!this.quizAttempts || this.quizAttempts.length === 0) return 0;

    const totalScore = this.quizAttempts.reduce((sum, attempt) => sum + attempt.percentage, 0);
    return totalScore / this.quizAttempts.length;
});

progressSchema.virtual('totalQuizzesPassed').get(function () {
    return this.quizAttempts?.filter(attempt => attempt.passed).length || 0;
});

progressSchema.virtual('totalLessonsCompleted').get(function () {
    return this.completedLessons?.length || 0;
});

// ============ METHODS ============

/**
 * Update progress percentage based on completed lessons
 */
progressSchema.methods.updateProgress = async function (totalLessons) {
    const completedCount = this.completedLessons?.length || 0;

    if (totalLessons > 0) {
        this.progress = Math.min(100, Math.round((completedCount / totalLessons) * 100));
    }

    // Check if course is completed
    if (this.progress === 100 && !this.isCompleted) {
        this.isCompleted = true;
        this.completedAt = new Date();
    }

    await this.save();
    return this.progress;
};

/**
 * Add completed lesson
 */
progressSchema.methods.addCompletedLesson = async function (lessonData) {
    // Check if already completed
    const alreadyCompleted = this.completedLessons.some(
        lesson => lesson.lessonId.toString() === lessonData.lessonId.toString()
    );

    if (!alreadyCompleted) {
        this.completedLessons.push({
            ...lessonData,
            completedAt: new Date()
        });

        // Update time tracking
        this.timeTracking.totalTimeSpent += lessonData.timeSpent || 0;
        this.timeTracking.lastAccessed = new Date();

        // Add daily activity
        await this.addDailyActivity(lessonData.timeSpent || 0, 1, 0);

        // Check for milestones
        await this.checkMilestones();
    }

    await this.save();
    return this;
};

/**
 * Add quiz attempt
 */
progressSchema.methods.addQuizAttempt = async function (quizData) {
    const attemptNumber = (this.quizAttempts?.filter(
        attempt => attempt.quizId.toString() === quizData.quizId.toString()
    ).length || 0) + 1;

    const percentage = (quizData.score / quizData.totalMarks) * 100;

    this.quizAttempts.push({
        ...quizData,
        attemptNumber,
        percentage,
        attemptedAt: new Date()
    });

    // Update time tracking
    this.timeTracking.lastAccessed = new Date();

    // Add daily activity
    await this.addDailyActivity(0, 0, 1);

    // Check for milestones
    await this.checkMilestones();

    await this.save();
    return this.quizAttempts[this.quizAttempts.length - 1];
};

/**
 * Add daily activity
 */
progressSchema.methods.addDailyActivity = async function (timeSpent, lessonsCompleted, quizzesTaken) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let dailyActivity = this.timeTracking.dailyActivity.find(
        activity => new Date(activity.date).setHours(0, 0, 0, 0) === today.getTime()
    );

    if (dailyActivity) {
        dailyActivity.timeSpent += timeSpent;
        dailyActivity.lessonsCompleted += lessonsCompleted;
        dailyActivity.quizzesTaken += quizzesTaken;
    } else {
        this.timeTracking.dailyActivity.push({
            date: today,
            timeSpent,
            lessonsCompleted,
            quizzesTaken
        });
    }

    // Keep only last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    this.timeTracking.dailyActivity = this.timeTracking.dailyActivity.filter(
        activity => new Date(activity.date) >= thirtyDaysAgo
    );
};

/**
 * Check and award milestones
 */
progressSchema.methods.checkMilestones = async function () {
    const milestones = [];

    // First lesson completed
    if (this.completedLessons?.length === 1) {
        milestones.push({
            type: 'lesson_complete',
            title: 'First Step',
            description: 'Completed your first lesson!',
            achievedAt: new Date()
        });
    }

    // 10 lessons completed
    if (this.completedLessons?.length === 10) {
        milestones.push({
            type: 'lesson_complete',
            title: 'Getting Started',
            description: 'Completed 10 lessons!',
            achievedAt: new Date()
        });
    }

    // 50% course completion
    if (this.progress >= 50 && this.progress < 100) {
        const hasHalfMilestone = this.milestones.some(m => m.type === 'course_half');
        if (!hasHalfMilestone) {
            milestones.push({
                type: 'course_half',
                title: 'Halfway There',
                description: 'You\'re 50% through the course!',
                achievedAt: new Date()
            });
        }
    }

    // First quiz pass
    const passedQuizzes = this.quizAttempts?.filter(a => a.passed).length || 0;
    if (passedQuizzes === 1) {
        milestones.push({
            type: 'quiz_pass',
            title: 'Quiz Master',
            description: 'Passed your first quiz!',
            achievedAt: new Date()
        });
    }

    // 7-day streak
    const streak = await this.calculateStreak();
    if (streak >= 7) {
        const hasStreakMilestone = this.milestones.some(m => m.type === 'streak_7days');
        if (!hasStreakMilestone) {
            milestones.push({
                type: 'streak_7days',
                title: 'Week Warrior',
                description: '7 day learning streak!',
                achievedAt: new Date()
            });
        }
    }

    // 30-day streak
    if (streak >= 30) {
        const hasStreakMilestone = this.milestones.some(m => m.type === 'streak_30days');
        if (!hasStreakMilestone) {
            milestones.push({
                type: 'streak_30days',
                title: 'Monthly Master',
                description: '30 day learning streak!',
                achievedAt: new Date()
            });
        }
    }

    if (milestones.length > 0) {
        this.milestones.push(...milestones);
    }
};

/**
 * Calculate current learning streak
 */
progressSchema.methods.calculateStreak = async function () {
    const activities = this.timeTracking.dailyActivity.sort((a, b) => b.date - a.date);
    let streak = 0;

    for (let i = 0; i < activities.length; i++) {
        const activity = activities[i];
        const activityDate = new Date(activity.date);
        const expectedDate = new Date();
        expectedDate.setDate(expectedDate.getDate() - i);

        if (activityDate.setHours(0, 0, 0, 0) === expectedDate.setHours(0, 0, 0, 0)) {
            streak++;
        } else {
            break;
        }
    }

    return streak;
};

/**
 * Get learning insights
 */
progressSchema.methods.getInsights = function () {
    const totalLessons = this.completedLessons?.length || 0;
    const totalQuizzes = this.quizAttempts?.length || 0;
    const avgQuizScore = this.averageQuizScore;
    const streak = this.calculateStreak();

    return {
        totalLessons,
        totalQuizzes,
        avgQuizScore,
        streak,
        progress: this.progress,
        isCompleted: this.isCompleted,
        timeSpent: this.timeTracking.totalTimeSpent,
        daysEnrolled: this.daysEnrolled,
        milestones: this.milestones,
        recentActivity: this.timeTracking.dailyActivity.slice(-7)
    };
};

/**
 * Reset progress (for course retake)
 */
progressSchema.methods.resetProgress = async function () {
    this.completedLessons = [];
    this.progress = 0;
    this.isCompleted = false;
    this.completedAt = null;
    this.timeTracking.firstAccessed = new Date();
    this.timeTracking.lastAccessed = new Date();

    await this.save();
    return this;
};

// ============ STATICS ============

/**
 * Get course completion statistics
 */
progressSchema.statics.getCourseStats = async function (courseId) {
    const stats = await this.aggregate([
        { $match: { course: mongoose.Types.ObjectId(courseId) } },
        {
            $group: {
                _id: null,
                totalEnrolled: { $sum: 1 },
                completed: {
                    $sum: {
                        $cond: [{ $eq: ['$isCompleted', true] }, 1, 0]
                    }
                },
                averageProgress: { $avg: '$progress' },
                averageTimeSpent: { $avg: '$timeTracking.totalTimeSpent' }
            }
        }
    ]);

    return stats[0] || {
        totalEnrolled: 0,
        completed: 0,
        averageProgress: 0,
        averageTimeSpent: 0
    };
};

/**
 * Get user's overall learning statistics
 */
progressSchema.statics.getUserStats = async function (userId) {
    const stats = await this.aggregate([
        { $match: { user: mongoose.Types.ObjectId(userId) } },
        {
            $group: {
                _id: null,
                totalCourses: { $sum: 1 },
                completedCourses: {
                    $sum: { $cond: [{ $eq: ['$isCompleted', true] }, 1, 0] }
                },
                averageProgress: { $avg: '$progress' },
                totalLessons: { $sum: { $size: '$completedLessons' } },
                totalQuizzes: { $sum: { $size: '$quizAttempts' } },
                totalTimeSpent: { $sum: '$timeTracking.totalTimeSpent' }
            }
        }
    ]);

    return stats[0] || {
        totalCourses: 0,
        completedCourses: 0,
        averageProgress: 0,
        totalLessons: 0,
        totalQuizzes: 0,
        totalTimeSpent: 0
    };
};

/**
 * Get students at risk (low engagement)
 */
progressSchema.statics.getAtRiskStudents = async function (courseId, threshold = 30) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - threshold);

    return await this.find({
        course: courseId,
        isCompleted: false,
        'timeTracking.lastAccessed': { $lt: thirtyDaysAgo },
        progress: { $lt: 50 }
    })
        .populate('user', 'name email')
        .sort({ 'timeTracking.lastAccessed': 1 });
};

// ============ PRE-SAVE HOOK ============
progressSchema.pre('save', function (next) {
    // Set first accessed if not set
    if (!this.timeTracking.firstAccessed) {
        this.timeTracking.firstAccessed = new Date();
    }

    // Update last accessed
    this.timeTracking.lastAccessed = new Date();

    next();
});

// ============ POST-SAVE HOOK ============
progressSchema.post('save', async function (doc) {
    // Update course completion stats
    if (doc.isCompleted && !doc.certificate.issued) {
        // Auto-generate certificate logic here
        console.log(`Course completed by user ${doc.user}`);
    }
});

const Progress = mongoose.model('Progress', progressSchema);
export default Progress;