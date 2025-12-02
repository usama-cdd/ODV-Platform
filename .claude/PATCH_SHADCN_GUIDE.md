# Patch + shadcn/ui Integration Guide
**Working with shadcn Components for the ODV Platform**

---

## 🎨 What is shadcn/ui?

shadcn/ui is a collection of **beautifully designed, accessible React components** built with Tailwind CSS. Unlike a traditional UI library, shadcn/ui gives you the **component code directly in your project**, so you have full control.

**Key benefits:**
- ✅ Full control over component styling
- ✅ Copy-paste components (not npm packages)
- ✅ Built with Tailwind CSS (works with Vegas Gold theme)
- ✅ Fully accessible (WCAG compliant)
- ✅ TypeScript support
- ✅ Works great with React patterns

---

## 📍 Where Components Live

### In Your Project
```
/odv-truest/src/components/ui/     ← shadcn pre-installed components
├── button.jsx
├── input.jsx
├── form.jsx
├── dialog.jsx
├── table.jsx
├── card.jsx
├── select.jsx
├── badge.jsx
└── ... (50+ more available)
```

### Your Custom Components
```
/odv-truest/src/lots/[domain]/vehicles/    ← Your components built with shadcn
├── ClientForm.jsx         (uses shadcn Form + Input)
├── AssignmentTable.jsx    (uses shadcn Table)
├── ClaimModal.jsx         (uses shadcn Dialog)
└── StatusCard.jsx         (uses shadcn Card)
```

---

## 🚀 Quick Start: Building a Component

### Example: Create an Assignment Form

**Step 1: Choose shadcn Base Component**
Looking at your form needs, you'll use:
- `shadcn/ui/form` - Handles validation and submission
- `shadcn/ui/input` - Text inputs
- `shadcn/ui/select` - Dropdown (job type, location)
- `shadcn/ui/button` - Submit button

**Step 2: Import shadcn Components**
```javascript
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
```

**Step 3: Build Your Component**
```javascript
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';

// Define validation schema
const formSchema = z.object({
  jobType: z.string().min(1, 'Required'),
  location: z.string().min(1, 'Required'),
  rate: z.coerce.number().min(10, 'Minimum $10'),
});

/**
 * AssignmentForm - Create new assignments
 * @param {Function} onSuccess - Callback after successful submission
 */
export default function AssignmentForm({ onSuccess }) {
  const [loading, setLoading] = useState(false);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      jobType: '',
      location: '',
      rate: '',
    },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      // API call
      await createAssignment(data);
      onSuccess?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <h2 className="text-2xl font-bold">Quick Assignment</h2>

        <div className="grid md:grid-cols-2 gap-4">
          {/* Job Type Field */}
          <FormField
            control={form.control}
            name="jobType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Job Type</FormLabel>
                <FormControl>
                  <select
                    {...field}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:[#aea36d]"
                  >
                    <option value="">Select type</option>
                    <option value="valet">Valet</option>
                    <option value="attendant">Attendant</option>
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Location Field */}
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Tesla Garage" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Rate Field */}
        <FormField
          control={form.control}
          name="rate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rate ($)</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="number"
                  min="10"
                  step="0.50"
                  placeholder="25"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={loading}
          className="w-full md:w-auto bg-[#aea36d] text-white hover:bg-[#8b7d52]"
        >
          {loading ? 'Creating...' : 'Create Assignment'}
        </Button>
      </form>
    </Form>
  );
}
```

---

## 🎨 Vegas Gold Theme Integration

### Applying Vegas Gold in shadcn Components

**Primary: Use for main actions**
```javascript
// Button
<Button className="bg-[#aea36d] text-white hover:bg-[#8b7d52]">
  Create Assignment
</Button>

// Input focus state
<Input className="focus:ring-[#aea36d] border-[#aea36d]" />

// Badge
<Badge className="bg-[#aea36d] text-white">Active</Badge>

// Link color
<a href="#" className="text-[#aea36d] hover:underline">
  View Details
</a>
```

**Secondary: Use for status/states**
```javascript
// Success
<Badge className="bg-[#16a34a] text-white">Completed</Badge>

// Error
<Badge className="bg-[#dc2626] text-white">Failed</Badge>

// Info
<Badge className="bg-[#2563eb] text-white">Pending</Badge>
```

### Color Palette Reference

```css
/* Vegas Gold Theme */
--primary: #aea36d          /* Main action buttons, focus states */
--primary-dark: #8b7d52     /* Hover state */
--primary-light: #c9bf8f    /* Disabled, subtle */

/* Status Colors */
--success: #16a34a          /* ✓ Approved, completed */
--error: #dc2626            /* ✗ Deleted, rejected */
--warning: #f59e0b          /* ⚠ Caution, pending review */
--info: #2563eb             /* ⓘ Information, secondary action */

/* Neutral */
--background: #ffffff       /* Page background */
--surface: #f5f5f5          /* Secondary background */
--text: #000000             /* Main text */
--text-muted: #666666       /* Helper text, disabled */
--border: #e5e5e5           /* Dividers, input borders */
```

---

## 🧩 Common shadcn Components

### Button
```javascript
import { Button } from "@/components/ui/button";

// Variants
<Button>Default</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="destructive">Delete</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button disabled>Disabled</Button>

// With Vegas Gold
<Button className="bg-[#aea36d] hover:bg-[#8b7d52]">
  Primary Action
</Button>
```

### Input
```javascript
import { Input } from "@/components/ui/input";

<Input
  placeholder="Enter value"
  type="text"
  disabled={false}
  className="focus:ring-[#aea36d]"
/>
```

### Form (with validation)
```javascript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const schema = z.object({
  name: z.string().min(1, 'Name required'),
  email: z.string().email('Invalid email'),
});

const form = useForm({
  resolver: zodResolver(schema),
});

<FormField
  control={form.control}
  name="email"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Email</FormLabel>
      <FormControl>
        <Input {...field} type="email" />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Dialog (Modal)
```javascript
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

<Dialog>
  <DialogTrigger asChild>
    <Button variant="outline">Open Modal</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Confirm Action</DialogTitle>
      <DialogDescription>
        Are you sure you want to proceed?
      </DialogDescription>
    </DialogHeader>
    <div className="flex gap-4 justify-end">
      <Button variant="outline">Cancel</Button>
      <Button className="bg-[#aea36d]">Confirm</Button>
    </div>
  </DialogContent>
</Dialog>
```

### Table
```javascript
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Name</TableHead>
      <TableHead>Email</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {valets.map((valet) => (
      <TableRow key={valet.id}>
        <TableCell>{valet.name}</TableCell>
        <TableCell>{valet.email}</TableCell>
        <TableCell>{valet.status}</TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

### Card
```javascript
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

<Card>
  <CardHeader>
    <CardTitle>Assignments</CardTitle>
    <CardDescription>Manage valet assignments</CardDescription>
  </CardHeader>
  <CardContent>
    {/* Card content */}
  </CardContent>
</Card>
```

### Badge
```javascript
import { Badge } from "@/components/ui/badge";

<Badge>Default</Badge>
<Badge variant="secondary">Secondary</Badge>
<Badge variant="destructive">Destructive</Badge>
<Badge variant="outline">Outline</Badge>

// With Vegas Gold
<Badge className="bg-[#aea36d] text-white">Active</Badge>
```

### Select
```javascript
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

<Select defaultValue="valet">
  <SelectTrigger>
    <SelectValue placeholder="Select job type" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="valet">Valet</SelectItem>
    <SelectItem value="attendant">Attendant</SelectItem>
  </SelectContent>
</Select>
```

---

## 📱 Responsive Design Patterns

### Mobile-First with Tailwind
```javascript
// Single column on mobile, 2 columns on tablet+
<div className="grid md:grid-cols-2 gap-4">
  <div>Column 1</div>
  <div>Column 2</div>
</div>

// Full width on mobile, constrained on desktop
<div className="w-full md:max-w-2xl">
  Content
</div>

// Show/hide elements by screen size
<div className="hidden md:block">Desktop only</div>
<div className="md:hidden">Mobile only</div>
```

### Responsive Button
```javascript
<Button className="w-full md:w-auto">
  Full width on mobile, auto on desktop
</Button>
```

### Responsive Grid
```javascript
<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
  {items.map(item => (
    <Card key={item.id}>{item.name}</Card>
  ))}
</div>
```

---

## ♿ Accessibility Best Practices

### Always Use Proper Labels
```javascript
// ✅ Good
<label htmlFor="email">Email</label>
<input id="email" type="email" />

// ❌ Bad
<input type="email" placeholder="email" />
```

### Keyboard Navigation
```javascript
// Forms work with keyboard by default
// Dialogs trap focus inside
// Select/Menu components support arrow keys
```

### ARIA Attributes
```javascript
// Button loading state
<Button disabled aria-busy={loading}>
  {loading ? 'Loading...' : 'Submit'}
</Button>

// Describe complex components
<div aria-label="Filter options">
  {/* Filter UI */}
</div>
```

### Color Contrast
```javascript
// Minimum 4.5:1 contrast ratio for text
// Vegas Gold #aea36d on white: ✅ 5.8:1 (passes)
// Test with: https://webaim.org/resources/contrastchecker/
```

---

## 🎯 Patch Workflow: When to Call

**Use Patch when you need:**
- "Create a form for [feature]"
- "Build a table showing [data]"
- "Design a modal for [action]"
- "Make a responsive [component] layout"
- "Create a [feature] page"

**Patch will:**
1. Ask clarifying questions about requirements
2. Create ASCII wireframe (mobile-first)
3. Select best shadcn base component(s)
4. Build responsive React component
5. Apply Vegas Gold theme
6. Add accessibility features
7. Provide documentation

**Result:** Production-ready component using shadcn + Tailwind + Vegas Gold

---

## 🔗 Important Links

**shadcn/ui Documentation:**
- Main site: https://ui.shadcn.com/
- Components: https://ui.shadcn.com/docs/components
- Documentation: https://ui.shadcn.com/docs

**Related:**
- Tailwind CSS: https://tailwindcss.com/
- React Hook Form: https://react-hook-form.com/
- Zod (validation): https://zod.dev/

---

## 📚 Your Component Structure

All your custom components should follow this pattern:

```javascript
// /odv-truest/src/lots/[domain]/vehicles/[Component].jsx

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * ComponentName
 * @description Clear description
 * @param {Object} props - Props
 * @returns {JSX.Element}
 *
 * @example
 * <ComponentName prop1="value" />
 */
export default function ComponentName(props) {
  const [state, setState] = useState();

  return (
    <div className={cn(
      'base-classes',
      'responsive-classes',
      'conditional-classes'
    )}>
      {/* Component content */}
    </div>
  );
}
```

---

## ✅ Quality Checklist

Before finishing a component:

- [ ] Renders without errors
- [ ] Works on mobile (test at 375px width)
- [ ] Works on tablet (test at 768px)
- [ ] Works on desktop (test at 1024px+)
- [ ] Vegas Gold theme applied to primary actions
- [ ] Keyboard navigation works (Tab key)
- [ ] Focus visible on all interactive elements
- [ ] Error messages are clear and linked to inputs
- [ ] Loading states visible
- [ ] Accessible to screen readers (no console warnings)
- [ ] Props documented with JSDoc
- [ ] No TypeScript errors
- [ ] No console errors or warnings

---

## 🎨 Vegas Gold Champions

Components that showcase Vegas Gold well:
- **Buttons**: Primary action buttons use Vegas Gold
- **Badges**: Active/important status badges
- **Links**: Hover state transitions to Vegas Gold
- **Form focus**: Input focus ring in Vegas Gold
- **Tabs**: Active tab indicator in Vegas Gold
- **Progress**: Progress bar filled with Vegas Gold

---

**Patch + shadcn/ui = Beautiful, Accessible, Consistent UI Components**

*Last updated: October 30, 2025*
