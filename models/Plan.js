import mongoose from 'mongoose';

const planSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  description: String,
  
  // Who created this plan
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  price: {
    type: Number,
    required: true,
    min: 0
  },
  
  duration: {
    type: Number,
    required: true
  },
  
  features: [String],
  
  // Courses included in this plan
  includedCourses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  }],
  
  maxCourses: {
    type: Number,
    default: null
  },
  
  isActive: {
    type: Boolean,
    default: true
  },
  
  popular: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

const Plan = mongoose.model('Plan', planSchema);
export default Plan;