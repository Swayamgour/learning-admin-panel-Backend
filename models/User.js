import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    
    required: true,
    unique: true,
    lowercase: true
  },
  phone: {
    type: Number,
    required: true,
    unique: true,
    // lowercase: true
  },
  password: {
    type: String,
    required: true,
    select: false
  },

  role: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Role',
    required: true
  },
  // Custom permissions override role permissions
  customPermissions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Permission'
  }],
  // Denied permissions (explicitly block)
  deniedPermissions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Permission'
  }],
  profileImage: String,
  phone: String,

  // Created by (track who created this user)
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  // Purchased plans
  purchasedPlans: [{
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plan'
    },
    purchaseDate: Date,
    expiryDate: Date,
    status: {
      type: String,
      enum: ['active', 'expired', 'cancelled'],
      default: 'active'
    }
  }],

  enrolledCourses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  }],

  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

// Check if user has permission
userSchema.methods.hasPermission = async function (permissionKey) {
  // Get role with populated permissions
  await this.populate('role');
  await this.populate('customPermissions');
  await this.populate('deniedPermissions');

  // Find permission by key
  const Permission = mongoose.model('Permission');
  const permission = await Permission.findOne({ key: permissionKey });

  if (!permission) return false;

  // Check denied permissions first
  if (this.deniedPermissions.some(p => p._id.toString() === permission._id.toString())) {
    return false;
  }

  // Check custom permissions
  if (this.customPermissions.some(p => p._id.toString() === permission._id.toString())) {
    return true;
  }

  // Check role permissions
  if (this.role?.permissions?.some(p => p.toString() === permission._id.toString())) {
    return true;
  }

  return false;
};

const User = mongoose.model('User', userSchema);
export default User;