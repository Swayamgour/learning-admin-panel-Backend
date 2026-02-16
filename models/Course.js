import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema({
  // ============ BASIC INFORMATION ============
  title: {
    type: String,
    required: [true, 'Course title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true
  },
  subtitle: {
    type: String,
    maxlength: [200, 'Subtitle cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Course description is required']
  },
  shortDescription: {
    type: String,
    maxlength: [500, 'Short description cannot exceed 500 characters']
  },

  // ============ MEDIA ============
  thumbnail: {
    url: {
      type: String,
      default: 'default-course.jpg'
    },
    publicId: String,
    alt: String
  },
  previewVideo: {
    url: String,
    publicId: String,
    duration: Number,
    thumbnail: String
  },
  promoVideo: {
    url: String,
    publicId: String,
    duration: Number
  },

  // ============ CATEGORY & TAGS ============
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  subcategory: String,
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  level: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'all-levels'],
    default: 'beginner'
  },
  language: {
    type: String,
    default: 'English'
  },

  // ============ INSTRUCTOR ============
  instructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  coInstructors: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  // ============ 🔴 ARRAY OF OBJECTS - MODULES ============
  modules: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    title: {
      type: String,
      required: [true, 'Module title is required'],
      trim: true
    },
    slug: String,
    description: {
      type: String,
      maxlength: [500, 'Module description cannot exceed 500 characters']
    },
    objective: String,
    order: {
      type: Number,
      required: true,
      min: 1
    },
    duration: {
      type: Number, // in minutes
      default: 0
    },

    // 🔴 NESTED ARRAY OF OBJECTS - LESSONS
    lessons: [{
      _id: {
        type: mongoose.Schema.Types.ObjectId,
        default: () => new mongoose.Types.ObjectId()
      },
      title: {
        type: String,
        required: [true, 'Lesson title is required'],
        trim: true
      },
      slug: String,
      description: String,
      contentType: {
        type: String,
        enum: ['video', 'article', 'quiz', 'assignment', 'presentation', 'audio'],
        required: true
      },
      order: {
        type: Number,
        required: true,
        min: 1
      },
      duration: {
        type: Number, // in minutes
        default: 0
      },
      isPreview: {
        type: Boolean,
        default: false
      },
      isPublished: {
        type: Boolean,
        default: true
      },

      // Content based on type
      content: {
        // For video lessons
        video: {
          url: String,
          publicId: String,
          duration: Number,
          thumbnail: String,
          width: Number,
          height: Number,
          subtitles: [{
            language: String,
            url: String,
            label: String
          }]
        },
        // For article lessons
        article: {
          body: {
            type: String,
            maxlength: [50000, 'Article body is too long']
          },
          readingTime: Number
        },
        // For presentation lessons
        presentation: {
          url: String,
          publicId: String,
          slides: Number,
          format: String
        },
        // For audio lessons
        audio: {
          url: String,
          publicId: String,
          duration: Number,
          transcript: String
        }
      },

      // 🔴 ARRAY OF OBJECTS - RESOURCES
      resources: [{
        _id: {
          type: mongoose.Schema.Types.ObjectId,
          default: () => new mongoose.Types.ObjectId()
        },
        title: {
          type: String,
          required: true
        },
        type: {
          type: String,
          enum: ['pdf', 'zip', 'doc', 'ppt', 'xls', 'image', 'link', 'other'],
          required: true
        },
        url: {
          type: String,
          required: true
        },
        publicId: String,
        size: Number, // in bytes
        duration: Number, // for audio/video
        pages: Number, // for PDF
        description: String,
        isFree: {
          type: Boolean,
          default: false
        },
        order: Number,
        uploadedAt: {
          type: Date,
          default: Date.now
        }
      }],

      // 🔴 ARRAY OF OBJECTS - QUIZ (if lesson type is quiz)
      quiz: {
        passingScore: {
          type: Number,
          default: 70
        },
        maxAttempts: {
          type: Number,
          default: 3
        },
        timeLimit: Number, // in minutes
        questions: [{
          _id: {
            type: mongoose.Schema.Types.ObjectId,
            default: () => new mongoose.Types.ObjectId()
          },
          question: {
            type: String,
            required: true
          },
          type: {
            type: String,
            enum: ['multiple-choice', 'true-false', 'short-answer', 'essay'],
            default: 'multiple-choice'
          },
          options: [{
            _id: {
              type: mongoose.Schema.Types.ObjectId,
              default: () => new mongoose.Types.ObjectId()
            },
            text: {
              type: String,
              required: true
            },
            isCorrect: {
              type: Boolean,
              default: false
            },
            order: Number
          }],
          correctAnswer: String, // for short answer
          points: {
            type: Number,
            default: 1
          },
          explanation: String,
          hints: [String],
          order: Number
        }]
      },

      // 🔴 ARRAY OF OBJECTS - ASSIGNMENT (if lesson type is assignment)
      assignment: {
        instructions: {
          type: String,
          required: true
        },
        dueDate: Date,
        totalPoints: {
          type: Number,
          default: 100
        },
        attachments: [{
          title: String,
          url: String,
          publicId: String,
          type: String
        }],
        submissionType: {
          type: String,
          enum: ['file', 'text', 'both'],
          default: 'both'
        },
        allowedFileTypes: [String],
        maxFileSize: {
          type: Number,
          default: 10485760 // 10MB
        }
      },

      createdAt: {
        type: Date,
        default: Date.now
      },
      updatedAt: {
        type: Date,
        default: Date.now
      }
    }],

    // 🔴 ARRAY OF OBJECTS - MODULE RESOURCES
    resources: [{
      _id: {
        type: mongoose.Schema.Types.ObjectId,
        default: () => new mongoose.Types.ObjectId()
      },
      title: String,
      type: String,
      url: String,
      publicId: String,
      size: Number,
      order: Number
    }],

    isPublished: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // ============ 🔴 ARRAY OF OBJECTS - REQUIREMENTS ============
  requirements: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    text: {
      type: String,
      required: true
    },
    order: Number,
    isOptional: {
      type: Boolean,
      default: false
    }
  }],

  // ============ 🔴 ARRAY OF OBJECTS - OUTCOMES ============
  outcomes: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    text: {
      type: String,
      required: true
    },
    order: Number,
    category: {
      type: String,
      enum: ['knowledge', 'skill', 'career'],
      default: 'skill'
    }
  }],

  // ============ 🔴 ARRAY OF OBJECTS - TARGET AUDIENCE ============
  targetAudience: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    text: {
      type: String,
      required: true
    },
    order: Number
  }],

  // ============ 🔴 ARRAY OF OBJECTS - FAQ ============
  faqs: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    question: {
      type: String,
      required: true
    },
    answer: {
      type: String,
      required: true
    },
    order: Number,
    isPublished: {
      type: Boolean,
      default: true
    }
  }],

  // ============ PRICING ============
  price: {
    type: Number,
    required: [true, 'Course price is required'],
    min: [0, 'Price cannot be negative']
  },
  discountPrice: {
    type: Number,
    min: [0, 'Discount price cannot be negative'],
    validate: {
      validator: function (value) {
        return !value || value < this.price;
      },
      message: 'Discount price must be less than regular price'
    }
  },
  currency: {
    type: String,
    default: 'USD',
    uppercase: true,
    enum: ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']
  },
  isFree: {
    type: Boolean,
    default: false
  },

  // ============ PLANS & ACCESS ============
  accessiblePlans: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan'
  }],
  hasCertificate: {
    type: Boolean,
    default: true
  },

  // ============ STATISTICS ============
  totalStudents: {
    type: Number,
    default: 0,
    min: 0
  },
  totalReviews: {
    type: Number,
    default: 0
  },
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
    set: val => Math.round(val * 10) / 10
  },
  totalDuration: {
    type: Number, // in minutes
    default: 0
  },
  totalLessons: {
    type: Number,
    default: 0
  },
  totalQuizzes: {
    type: Number,
    default: 0
  },
  totalAssignments: {
    type: Number,
    default: 0
  },

  // ============ SEARCH & SEO ============
  searchKeywords: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  seoMetadata: {
    metaTitle: {
      type: String,
      maxlength: 60
    },
    metaDescription: {
      type: String,
      maxlength: 160
    },
    metaKeywords: [String],
    canonicalUrl: String,
    ogImage: String
  },

  // ============ STATUS & DATES ============
  status: {
    type: String,
    enum: ['draft', 'published', 'under-review', 'rejected', 'archived'],
    default: 'draft',
    index: true
  },
  featured: {
    type: Boolean,
    default: false,
    index: true
  },
  isApproved: {
    type: Boolean,
    default: false
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  rejectionReason: String,

  publishedAt: Date,
  archivedAt: Date,

  // ============ METADATA ============
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  version: {
    type: Number,
    default: 1
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ============ INDEXES ============
courseSchema.index({ title: 'text', description: 'text', subtitle: 'text' });
courseSchema.index({ status: 1, featured: 1 });
courseSchema.index({ instructor: 1, status: 1 });
courseSchema.index({ category: 1, level: 1 });
courseSchema.index({ price: 1, averageRating: -1 });

// ============ VIRTUALS ============
courseSchema.virtual('reviews', {
  ref: 'Review',
  localField: '_id',
  foreignField: 'course'
});

courseSchema.virtual('discountPercentage').get(function () {
  if (this.discountPrice && this.price) {
    return Math.round(((this.price - this.discountPrice) / this.price) * 100);
  }
  return 0;
});

courseSchema.virtual('isDiscounted').get(function () {
  return this.discountPrice && this.discountPrice < this.price;
});

// ============ PRE-SAVE HOOKS ============
courseSchema.pre('save', function (next) {
  // Generate slug from title
  if (this.isModified('title')) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  // Calculate total duration
  if (this.isModified('modules')) {
    this.totalDuration = this.modules.reduce((moduleAcc, module) => {
      return moduleAcc + module.lessons.reduce((lessonAcc, lesson) => {
        return lessonAcc + (lesson.duration || 0);
      }, 0);
    }, 0);
  }

  // Calculate total lessons
  if (this.isModified('modules')) {
    this.totalLessons = this.modules.reduce((total, module) => {
      return total + module.lessons.length;
    }, 0);
  }

  // Count quizzes and assignments
  if (this.isModified('modules')) {
    let quizCount = 0;
    let assignmentCount = 0;

    this.modules.forEach(module => {
      module.lessons.forEach(lesson => {
        if (lesson.contentType === 'quiz') quizCount++;
        if (lesson.contentType === 'assignment') assignmentCount++;
      });
    });

    this.totalQuizzes = quizCount;
    this.totalAssignments = assignmentCount;
  }

  next();
});

// ============ METHODS ============

/**
 * Get module by order
 */
courseSchema.methods.getModuleByOrder = function (order) {
  return this.modules.find(m => m.order === order);
};

/**
 * Get lesson by module and lesson order
 */
courseSchema.methods.getLesson = function (moduleOrder, lessonOrder) {
  const module = this.getModuleByOrder(moduleOrder);
  if (!module) return null;
  return module.lessons.find(l => l.order === lessonOrder);
};

/**
 * Add module
 */
courseSchema.methods.addModule = async function (moduleData) {
  const newModule = {
    ...moduleData,
    _id: new mongoose.Types.ObjectId(),
    order: this.modules.length + 1,
    lessons: [],
    resources: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };

  this.modules.push(newModule);
  await this.save();
  return newModule;
};

/**
 * Add lesson to module
 */
courseSchema.methods.addLesson = async function (moduleId, lessonData) {
  const module = this.modules.id(moduleId);
  if (!module) throw new Error('Module not found');

  const newLesson = {
    ...lessonData,
    _id: new mongoose.Types.ObjectId(),
    order: module.lessons.length + 1,
    resources: lessonData.resources || [],
    createdAt: new Date(),
    updatedAt: new Date()
  };

  module.lessons.push(newLesson);
  module.updatedAt = new Date();

  await this.save();
  return newLesson;
};

/**
 * Add resource to lesson
 */
courseSchema.methods.addLessonResource = async function (moduleId, lessonId, resourceData) {
  const module = this.modules.id(moduleId);
  if (!module) throw new Error('Module not found');

  const lesson = module.lessons.id(lessonId);
  if (!lesson) throw new Error('Lesson not found');

  const newResource = {
    ...resourceData,
    _id: new mongoose.Types.ObjectId(),
    order: (lesson.resources?.length || 0) + 1,
    uploadedAt: new Date()
  };

  if (!lesson.resources) lesson.resources = [];
  lesson.resources.push(newResource);
  lesson.updatedAt = new Date();

  await this.save();
  return newResource;
};

/**
 * Add requirement
 */
courseSchema.methods.addRequirement = async function (text, isOptional = false) {
  const newRequirement = {
    _id: new mongoose.Types.ObjectId(),
    text,
    isOptional,
    order: (this.requirements?.length || 0) + 1
  };

  if (!this.requirements) this.requirements = [];
  this.requirements.push(newRequirement);
  await this.save();
  return newRequirement;
};

/**
 * Add outcome
 */
courseSchema.methods.addOutcome = async function (text, category = 'skill') {
  const newOutcome = {
    _id: new mongoose.Types.ObjectId(),
    text,
    category,
    order: (this.outcomes?.length || 0) + 1
  };

  if (!this.outcomes) this.outcomes = [];
  this.outcomes.push(newOutcome);
  await this.save();
  return newOutcome;
};

/**
 * Add FAQ
 */
courseSchema.methods.addFAQ = async function (question, answer) {
  const newFAQ = {
    _id: new mongoose.Types.ObjectId(),
    question,
    answer,
    order: (this.faqs?.length || 0) + 1
  };

  if (!this.faqs) this.faqs = [];
  this.faqs.push(newFAQ);
  await this.save();
  return newFAQ;
};

/**
 * Reorder modules
 */
courseSchema.methods.reorderModules = async function (moduleOrders) {
  // moduleOrders: [{ moduleId, newOrder }]
  moduleOrders.forEach(({ moduleId, newOrder }) => {
    const module = this.modules.id(moduleId);
    if (module) {
      module.order = newOrder;
      module.updatedAt = new Date();
    }
  });

  // Sort modules array by order
  this.modules.sort((a, b) => a.order - b.order);
  await this.save();
};

/**
 * Update course statistics
 */
courseSchema.methods.updateStats = async function () {
  // Update student count
  this.totalStudents = await mongoose.model('Enrollment').countDocuments({
    course: this._id,
    status: 'active'
  });

  // Update ratings
  const ratingStats = await mongoose.model('Review').aggregate([
    { $match: { course: this._id } },
    {
      $group: {
        _id: null,
        average: { $avg: '$rating' },
        count: { $sum: 1 }
      }
    }
  ]);

  if (ratingStats.length > 0) {
    this.averageRating = ratingStats[0].average;
    this.totalReviews = ratingStats[0].count;
  }

  await this.save();
};

// ============ STATICS ============

/**
 * Get popular courses
 */
courseSchema.statics.getPopularCourses = async function (limit = 10) {
  return this.find({ status: 'published' })
    .sort({ totalStudents: -1, averageRating: -1 })
    .limit(limit)
    .populate('instructor', 'name email profileImage')
    .populate('category', 'name');
};

/**
 * Get featured courses
 */
courseSchema.statics.getFeaturedCourses = async function (limit = 8) {
  return this.find({ status: 'published', featured: true })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('instructor', 'name email profileImage');
};

/**
 * Search courses
 */
courseSchema.statics.searchCourses = async function (query, filters = {}) {
  const searchQuery = {
    status: 'published',
    ...filters
  };

  if (query) {
    searchQuery.$text = { $search: query };
  }

  return this.find(searchQuery)
    .sort(query ? { score: { $meta: 'textScore' } } : { createdAt: -1 })
    .populate('instructor', 'name email profileImage')
    .populate('category', 'name');
};

const Course = mongoose.model('Course', courseSchema);
export default Course;