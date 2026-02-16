import mongoose from 'mongoose';

const quizSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  description: String,
  
  // Who created this quiz
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Associated course
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  },
  
  questions: [{
    question: {
      type: String,
      required: true
    },
    options: [String],
    correctAnswer: {
      type: Number,
      required: true
    },
    explanation: String,
    marks: {
      type: Number,
      default: 1
    }
  }],
  
  passingMarks: {
    type: Number,
    required: true
  },
  
  timeLimit: Number,
  
  attemptsAllowed: {
    type: Number,
    default: 1
  },
  
  status: {
    type: String,
    enum: ['draft', 'published'],
    default: 'draft'
  }
}, {
  timestamps: true
});

const Quiz = mongoose.model('Quiz', quizSchema);
export default Quiz;