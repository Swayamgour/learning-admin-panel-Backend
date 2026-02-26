import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema({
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

  // Media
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
    duration: Number
  },

  // Categorization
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
    // enum: ["Hindi", "English"],
    default: 'English'
  },


  courseLanguage: {
    type: String,
    enum: ["Hindi", "English"],
    default: 'English'
  },
  // Instructor
  instructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  creatorRole: {
    type: String,
    enum: ['superadmin', 'admin', 'manager'],
    required: true
  },

  // Modules
  modules: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Module'
  }],

  // Quiz
  quiz: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Quiz'
  },

  // Plan Access
  accessiblePlans: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan'
  }],

  // Pricing
  price: {
    type: Number,
    // required: [true, 'Course price is required'],
    min: [0, 'Price cannot be negative']
  },
  discountPrice: {
    type: Number,
    min: [0, 'Discount price cannot be negative'],
    // validate: {
    //   validator: function (value) {
    //     return !value || value < this.price;
    //   },
    //   message: 'Discount price must be less than regular price'
    // }
  },
  currency: {
    type: String,
    default: 'USD',
    enum: ['USD', 'EUR', 'GBP', 'INR']
  },
  isFree: {
    type: Boolean,
    default: false
  },

  // Requirements & Outcomes
  requirements: [{
    text: String,
    order: Number
  }],
  outcomes: [{
    text: String,
    order: Number
  }],

  // Statistics
  totalStudents: {
    type: Number,
    default: 0
  },
  totalReviews: {
    type: Number,
    default: 0
  },
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalDuration: {
    type: Number, // in minutes
    default: 0
  },
  totalLessons: {
    type: Number,
    default: 0
  },

  // Status
  status: {
    type: String,
    enum: ['draft', 'published', 'under-review', 'rejected', 'archived'],
    default: 'draft',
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

  // Timestamps
  publishedAt: Date,
  lastUpdated: {
    type: Date,
    default: Date.now
  }

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual populate for reviews
courseSchema.virtual('reviews', {
  ref: 'Review',
  foreignField: 'course',
  localField: '_id'
});

// Generate slug before saving
courseSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }
  next();
});

// Index for search
courseSchema.index({ title: 'text', description: 'text', subtitle: 'text' });
courseSchema.index({ status: 1, isApproved: 1 });
courseSchema.index({ instructor: 1, status: 1 });
courseSchema.index({ category: 1, level: 1 });

const Course = mongoose.model('Course', courseSchema);
export default Course;