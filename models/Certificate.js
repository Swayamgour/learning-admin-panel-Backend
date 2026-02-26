import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true
    },

    enrollment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enrollment'
    },

    certificateNumber: {
      type: String,
      unique: true
    },

    issuedAt: {
      type: Date,
      default: Date.now
    },

    grade: {
      type: String
    },

    score: {
      type: Number
    },

    completionPercentage: {
      type: Number,
      default: 100
    },

    certificateUrl: {
      type: String
    },

    isRevoked: {
      type: Boolean,
      default: false
    },

    revokedAt: Date,
    revokedReason: String
  },
  {
    timestamps: true
  }
);


// 🔥 Auto-generate certificate number
certificateSchema.pre('save', function (next) {
  if (!this.certificateNumber) {
    this.certificateNumber =
      'CERT-' +
      Date.now() +
      '-' +
      Math.floor(1000 + Math.random() * 9000);
  }
  next();
});

const Certificate = mongoose.model('Certificate', certificateSchema);

export default Certificate;