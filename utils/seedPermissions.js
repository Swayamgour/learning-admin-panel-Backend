import Permission from '../models/Permission.js';
import Role from '../models/Role.js';
import User from '../models/User.js';
import mongoose from 'mongoose';

export const seedPermissions = async () => {
  try {
    // Define all permissions by module
    const permissions = [
      // Course permissions
      { name: 'Create Course', key: 'create_course', module: 'courses', description: 'Can create new courses' },
      { name: 'Edit Course', key: 'edit_course', module: 'courses', description: 'Can edit any course' },
      { name: 'Delete Course', key: 'delete_course', module: 'courses', description: 'Can delete any course' },
      { name: 'Publish Course', key: 'publish_course', module: 'courses', description: 'Can publish/unpublish courses' },

      // Quiz permissions
      { name: 'Create Quiz', key: 'create_quiz', module: 'quizzes', description: 'Can create new quizzes' },
      { name: 'Edit Quiz', key: 'edit_quiz', module: 'quizzes', description: 'Can edit any quiz' },
      { name: 'Delete Quiz', key: 'delete_quiz', module: 'quizzes', description: 'Can delete any quiz' },

      // Plan permissions
      { name: 'Create Plan', key: 'create_plan', module: 'plans', description: 'Can create new plans' },
      { name: 'Edit Plan', key: 'edit_plan', module: 'plans', description: 'Can edit any plan' },
      { name: 'Delete Plan', key: 'delete_plan', module: 'plans', description: 'Can delete any plan' },

      // User permissions
      { name: 'View Users', key: 'view_users', module: 'users', description: 'Can view users list' },
      { name: 'Create User', key: 'create_user', module: 'users', description: 'Can create new users' },
      { name: 'Edit User', key: 'edit_user', module: 'users', description: 'Can edit users' },
      { name: 'Delete User', key: 'delete_user', module: 'users', description: 'Can delete users' },
      { name: 'Manage Permissions', key: 'manage_permissions', module: 'users', description: 'Can assign permissions to users' },

      // Role permissions
      { name: 'View Roles', key: 'view_roles', module: 'roles', description: 'Can view roles' },
      { name: 'Create Role', key: 'create_role', module: 'roles', description: 'Can create new roles' },
      { name: 'Edit Role', key: 'edit_role', module: 'roles', description: 'Can edit roles' },
      { name: 'Delete Role', key: 'delete_role', module: 'roles', description: 'Can delete roles' },

      // Permission permissions
      { name: 'View Permissions', key: 'view_permissions', module: 'permissions', description: 'Can view permissions' },
      { name: 'Create Permission', key: 'create_permission', module: 'permissions', description: 'Can create new permissions' },
      { name: 'Edit Permission', key: 'edit_permission', module: 'permissions', description: 'Can edit permissions' },
      { name: 'Delete Permission', key: 'delete_permission', module: 'permissions', description: 'Can delete permissions' },

      // Reports permissions
      { name: 'View Reports', key: 'view_reports', module: 'reports', description: 'Can view reports' },
      { name: 'Export Reports', key: 'export_reports', module: 'reports', description: 'Can export reports' },

      // Settings permissions
      { name: 'Manage Settings', key: 'manage_settings', module: 'settings', description: 'Can manage system settings' }
    ];

    // Insert permissions
    for (const perm of permissions) {
      await Permission.findOneAndUpdate(
        { key: perm.key },
        perm,
        { upsert: true, new: true }
      );
    }

    console.log('✅ Permissions seeded successfully');

    // Get all permission IDs
    const allPermissions = await Permission.find();

    // Define role permissions
    const adminPermissions = allPermissions.filter(p =>
      !p.key?.includes('permission') && // Admins can't manage permissions
      !p.key?.includes('role') && // Admins can't manage roles
      !p.key?.includes('settings') // Admins can't manage settings
    ).map(p => p._id);

    const managerPermissions = allPermissions.filter(p =>
      ['create_course', 'edit_course', 'delete_course',
        'create_quiz', 'edit_quiz', 'delete_quiz',
        'view_users', 'view_reports']?.includes(p.key)
    ).map(p => p._id);

    const userPermissions = []; // No permissions by default

    // Update roles
    await Role.findOneAndUpdate(
      { key: 'admin' },
      {
        name: 'Administrator',
        key: 'admin',
        description: 'Can manage courses, quizzes, plans, and users',
        permissions: adminPermissions,
        phone: "9999999999",
        isDefault: false,
        isActive: true
      },
      { upsert: true, new: true }
    );

    await Role.findOneAndUpdate(
      { key: 'manager' },
      {
        name: 'Manager',
        key: 'manager',
        description: 'Can create and manage courses and quizzes',
        permissions: managerPermissions,
        phone: "9999999998",

        isDefault: false,
        isActive: true
      },
      { upsert: true, new: true }
    );

    await Role.findOneAndUpdate(
      { key: 'user' },
      {
        name: 'User',
        key: 'user',
        description: 'Regular user who can purchase plans and access courses',
        permissions: userPermissions,
        isDefault: true,
        isActive: true
      },
      { upsert: true, new: true }
    );

    await Role.findOneAndUpdate(
      { key: 'superadmin' },
      {
        name: 'Super Admin',
        key: 'superadmin',
        description: 'Full system access',
        permissions: allPermissions.map(p => p._id),
        isDefault: false,
        phone: "9999999990",

        isActive: true
      },
      { upsert: true, new: true }
    );

    console.log('✅ Roles seeded successfully');

    // Create default superadmin if not exists
    const superadminRole = await Role.findOne({ key: 'superadmin' });
    const adminRole = await Role.findOne({ key: 'admin' });

    const superadminExists = await User.findOne({ email: 'superadmin@lms.com' });

    if (!superadminExists) {
      await User.create({
        name: 'Super Admin',
        email: 'superadmin@lms.com',
        password: 'super@123',
        role: superadminRole._id,
        isActive: true
      });
      console.log('✅ Superadmin created successfully');
    }

    // Create default admin if not exists
    const adminExists = await User.findOne({ email: 'admin@lms.com' });

    if (!adminExists) {
      await User.create({
        name: 'Admin User',
        email: 'admin@lms.com',
        password: 'admin@123',
        role: adminRole._id,
        isActive: true
      });
      console.log('✅ Default admin created successfully');
    }

  } catch (error) {
    console.error('❌ Error seeding permissions:', error);
  }
};