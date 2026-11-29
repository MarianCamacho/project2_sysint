import { supabase } from '../supabaseClient.js'

function formatRole(role) {
  return role === 'instructor' ? 'Professor' : 'Student'
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : ''
}

function fileTypeFromPath(path) {
  const extension = path?.split('.').pop()?.toUpperCase()
  return extension && extension !== path.toUpperCase() ? extension : 'FILE'
}

const documentMimeTypes = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

export async function createCourse(title, description = '') {
  const { data, error } = await supabase.rpc('create_course', {
    requested_title: title.trim(),
    requested_description: description.trim() || null,
  })

  if (error) throw error
  if (!data?.[0]) throw new Error('The course was not created.')
  return data[0]
}

export async function updateCourse(courseId, title, description = '') {
  const { data, error } = await supabase
    .from('courses')
    .update({
      title: title.trim(),
      description: description.trim() || null,
    })
    .eq('id', courseId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Course not found or you do not have permission to edit it.')
}

export async function deleteCourse(courseId, storagePaths = []) {
  const { data, error } = await supabase
    .from('courses')
    .delete()
    .eq('id', courseId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Course not found or you do not have permission to delete it.')

  const paths = [...new Set(storagePaths.filter(Boolean))]
  for (let index = 0; index < paths.length; index += 100) {
    const { error: cleanupError } = await supabase.storage
      .from('course-documents')
      .remove(paths.slice(index, index + 100))

    if (cleanupError) {
      const error = new Error(
        `Course deleted, but some private document files could not be removed: ${cleanupError.message}`
      )
      error.courseDeleted = true
      throw error
    }
  }
}

export async function joinCourse(code) {
  const { data, error } = await supabase.rpc('join_course', {
    requested_code: code.trim(),
  })

  if (error) throw error
  if (!data?.[0]) throw new Error('The course was not joined.')
  return data[0]
}

export async function fetchCourseMembers(courseId) {
  const { data, error } = await supabase.rpc('get_course_members_with_ids', {
    requested_course_id: courseId,
  })

  if (error) throw error
  return data || []
}

export async function leaveCourse(courseId) {
  const user = await getCurrentUser()
  const { data, error } = await supabase
    .from('enrollments')
    .delete()
    .eq('course_id', courseId)
    .eq('student_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('You are no longer enrolled in this course.')
}

export async function removeCourseStudent(courseId, studentId) {
  if (!studentId) throw new Error('This student could not be identified. Refresh the course and try again.')
  const { data, error } = await supabase
    .from('enrollments')
    .delete()
    .eq('course_id', courseId)
    .eq('student_id', studentId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('This student is no longer enrolled in the course.')
}

function validateCommentTarget(targetType, targetId) {
  if (!['task', 'material'].includes(targetType)) {
    throw new Error('Choose a valid comment target.')
  }
  if (!targetId) throw new Error('The comment target is no longer available.')
}

const commentSelection = `
  id,
  course_id,
  target_type,
  target_id,
  author_id,
  body,
  created_at,
  author:profiles!comments_author_id_fkey(id, full_name, role)
`

export async function listComments(targetType, targetId, courseId) {
  validateCommentTarget(targetType, targetId)
  let query = supabase
    .from('comments')
    .select(commentSelection)
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .order('created_at', { ascending: true })

  if (courseId !== undefined) {
    query = courseId === null
      ? query.is('course_id', null)
      : query.eq('course_id', courseId)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function addComment({ courseId = null, targetType, targetId, body }) {
  validateCommentTarget(targetType, targetId)
  const normalizedBody = String(body ?? '').trim()
  if (!normalizedBody || normalizedBody.length > 2000) {
    throw new Error('Comment must contain 1 to 2000 characters.')
  }

  const user = await getCurrentUser()
  const { data, error } = await supabase
    .from('comments')
    .insert({
      course_id: courseId,
      target_type: targetType,
      target_id: targetId,
      author_id: user.id,
      body: normalizedBody,
    })
    .select(commentSelection)
    .single()

  if (error) throw error
  return data
}

export async function deleteComment(commentId) {
  const { data, error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Comment not found or you do not have permission to delete it.')
}

function validateCourseFile(file) {
  if (!file) throw new Error('Choose a file.')
  const extension = file.name.split('.').pop()?.toLowerCase()
  const contentType = documentMimeTypes[extension]
  if (!contentType) {
    throw new Error('Choose a PDF, PowerPoint, Word document, JPG, or PNG file.')
  }
  return { extension, contentType }
}

async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Sign in before managing course files.')
  return data.user
}

async function removeStoredFile(bucket, path) {
  if (!path) return
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
}

export async function uploadCourseDocument({ courseId, file, title, description = '' }) {
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Document title must contain 1 to 200 characters.')
  }
  const { extension, contentType } = validateCourseFile(file)
  const user = await getCurrentUser()
  const storagePath = `${courseId}/${user.id}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from('course-documents')
    .upload(storagePath, file, {
      contentType,
      upsert: false,
    })

  if (uploadError) throw uploadError

  const { error: metadataError } = await supabase
    .from('presentations')
    .insert({
      course_id: courseId,
      kind: 'instructor_resource',
      title: title.trim(),
      description: description.trim() || null,
      storage_path: storagePath,
    })

  if (metadataError) {
    const { error: cleanupError } = await supabase.storage
      .from('course-documents')
      .remove([storagePath])
    if (cleanupError) {
      throw new Error(
        `${metadataError.message} The uploaded file could not be removed: ${cleanupError.message}`
      )
    }
    throw metadataError
  }
}

export async function uploadLearningMaterial({ file, title, description = '' }) {
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Material title must contain 1 to 200 characters.')
  }
  const { extension, contentType } = validateCourseFile(file)
  const user = await getCurrentUser()
  const storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from('shared-materials')
    .upload(storagePath, file, { contentType, upsert: false })

  if (uploadError) throw uploadError

  const { data, error: metadataError } = await supabase
    .from('learning_materials')
    .insert({
      title: title.trim(),
      description: description.trim() || null,
      storage_path: storagePath,
    })
    .select('id')
    .single()

  if (metadataError) {
    try {
      await removeStoredFile('shared-materials', storagePath)
    } catch (cleanupError) {
      throw new Error(
        `${metadataError.message} The uploaded file could not be removed: ${cleanupError.message}`
      )
    }
    throw metadataError
  }

  return data
}

export async function getLearningMaterialUrl(storagePath) {
  const { data, error } = await supabase.storage
    .from('shared-materials')
    .createSignedUrl(storagePath, 300)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Could not create a secure learning-material link.')
  return data.signedUrl
}

export async function updateCourseDocument({
  courseId,
  documentId,
  oldStoragePath,
  file,
  title,
  description = '',
}) {
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Document title must contain 1 to 200 characters.')
  }

  let newStoragePath = oldStoragePath
  if (file) {
    const { extension, contentType } = validateCourseFile(file)
    const user = await getCurrentUser()
    newStoragePath = `${courseId}/${user.id}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage
      .from('course-documents')
      .upload(newStoragePath, file, { contentType, upsert: false })
    if (uploadError) throw uploadError
  }

  const { data, error } = await supabase
    .from('presentations')
    .update({
      title: title.trim(),
      description: description.trim() || null,
      storage_path: newStoragePath,
    })
    .eq('id', documentId)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    if (file && newStoragePath !== oldStoragePath) {
      try {
        await removeStoredFile('course-documents', newStoragePath)
      } catch (cleanupError) {
        throw new Error(
          `${error?.message || 'You do not have permission to edit this file.'} The replacement upload could not be removed: ${cleanupError.message}`
        )
      }
    }
    if (error) throw error
    throw new Error('File not found or you do not have permission to edit it.')
  }

  if (file && oldStoragePath && newStoragePath !== oldStoragePath) {
    try {
      await removeStoredFile('course-documents', oldStoragePath)
    } catch (cleanupError) {
      const error = new Error(
        `File details were updated, but the old private file could not be removed: ${cleanupError.message}`
      )
      error.documentUpdated = true
      throw error
    }
  }
}

export async function deleteCourseDocument(documentId, storagePath) {
  const { data, error } = await supabase
    .from('presentations')
    .delete()
    .eq('id', documentId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('File not found or you do not have permission to delete it.')

  try {
    await removeStoredFile('course-documents', storagePath)
  } catch (cleanupError) {
    const error = new Error(
      `The file record was deleted, but its private storage file could not be removed: ${cleanupError.message}`
    )
    error.documentDeleted = true
    throw error
  }
}

export async function deleteLearningMaterial(materialId, storagePath) {
  const { data, error } = await supabase
    .from('learning_materials')
    .delete()
    .eq('id', materialId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Material not found or you do not have permission to delete it.')

  if (storagePath) {
    await removeStoredFile('shared-materials', storagePath)
  }
}

export async function createCourseTask({ courseId, title, description = '', dueAt }) {
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Task title must contain 1 to 200 characters.')
  }
  const parsedDueAt = new Date(dueAt)
  if (Number.isNaN(parsedDueAt.getTime())) throw new Error('Choose a valid task deadline.')
  if (parsedDueAt.getTime() <= Date.now()) {
    throw new Error('Choose a deadline in the future.')
  }

  const { data, error } = await supabase
    .from('exercises')
    .insert({
      course_id: courseId,
      title: title.trim(),
      description: description.trim() || null,
      due_at: parsedDueAt.toISOString(),
      is_published: true,
    })
    .select('id')
    .single()

  if (error) throw error
  return data
}

export async function updateCourseTask({ taskId, title, description = '', dueAt }) {
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Task title must contain 1 to 200 characters.')
  }
  const parsedDueAt = new Date(dueAt)
  if (Number.isNaN(parsedDueAt.getTime())) throw new Error('Choose a valid task deadline.')
  if (parsedDueAt.getTime() <= Date.now()) {
    throw new Error('Choose a deadline in the future.')
  }

  const { data, error } = await supabase
    .from('exercises')
    .update({
      title: title.trim(),
      description: description.trim() || null,
      due_at: parsedDueAt.toISOString(),
    })
    .eq('id', taskId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Task not found or you do not have permission to edit it.')
}

export async function setCourseTaskPublished(taskId, isPublished) {
  const { data, error } = await supabase
    .from('exercises')
    .update({ is_published: isPublished })
    .eq('id', taskId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Task not found or you do not have permission to change it.')
}

export async function deleteCourseTask(taskId) {
  const { data, error } = await supabase
    .from('exercises')
    .delete()
    .eq('id', taskId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Task not found or you do not have permission to delete it.')
}

export async function unsubmitCourseTask(taskId) {
  const user = await getCurrentUser()
  const { data: submission, error: findError } = await supabase
    .from('submissions')
    .select('id, storage_path')
    .eq('exercise_id', taskId)
    .eq('student_id', user.id)
    .maybeSingle()

  if (findError) throw findError
  if (!submission) throw new Error('You have no submitted work for this task.')

  const { error: deleteError } = await supabase
    .from('submissions')
    .delete()
    .eq('id', submission.id)
    .eq('student_id', user.id)

  if (deleteError) throw deleteError
  if (submission.storage_path) {
    await removeStoredFile('course-submissions', submission.storage_path)
  }
}

export async function submitCourseTask({
  courseId,
  taskId,
  answerText,
  file,
  previousSubmission,
}) {
  const normalizedAnswer = answerText.trim() || null
  if (!normalizedAnswer && !file && !previousSubmission?.storagePath) {
    throw new Error('Write a response or attach a file before submitting.')
  }
  if (normalizedAnswer && normalizedAnswer.length > 20000) {
    throw new Error('Written responses must be 20000 characters or fewer.')
  }

  let newStoragePath = previousSubmission?.storagePath || null
  let uploadedPath = null
  if (file) {
    const { extension, contentType } = validateCourseFile(file)
    const user = await getCurrentUser()
    uploadedPath = `${courseId}/${taskId}/${user.id}/${crypto.randomUUID()}.${extension}`
    newStoragePath = uploadedPath
    const { error: uploadError } = await supabase.storage
      .from('course-submissions')
      .upload(uploadedPath, file, { contentType, upsert: false })
    if (uploadError) throw uploadError
  }

  const { data, error } = await supabase.rpc('submit_course_task', {
    requested_exercise_id: taskId,
    requested_answer_text: normalizedAnswer,
    requested_storage_path: newStoragePath,
  })

  if (error || !data?.[0]) {
    if (uploadedPath) {
      try {
        await removeStoredFile('course-submissions', uploadedPath)
      } catch (cleanupError) {
        throw new Error(
          `${error?.message || 'The submission was not saved.'} The uploaded file could not be removed: ${cleanupError.message}`
        )
      }
    }
    if (error) throw error
    throw new Error('The task submission was not saved.')
  }

  const previousPath = previousSubmission?.storagePath
  if (uploadedPath && previousPath && previousPath !== uploadedPath) {
    try {
      await removeStoredFile('course-submissions', previousPath)
    } catch (cleanupError) {
      const error = new Error(
        `Your submission was saved, but the previous private file could not be removed: ${cleanupError.message}`
      )
      error.submissionSaved = true
      throw error
    }
  }
}

export async function getTaskSubmissionUrl(storagePath) {
  const { data, error } = await supabase.storage
    .from('course-submissions')
    .createSignedUrl(storagePath, 300)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Could not create a secure submission link.')
  return data.signedUrl
}

export async function fetchTaskNotifications() {
  const { error: refreshError } = await supabase.rpc('refresh_task_notifications')
  if (refreshError) throw refreshError

  const { data, error } = await supabase
    .from('lms_notifications')
    .select('id, exercise_id, notification_type, title, message, is_read, created_at')
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return data || []
}

export async function markTaskNotificationRead(notificationId) {
  const { data, error } = await supabase
    .from('lms_notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Notification not found or not available to your account.')
}

export async function markAllTaskNotificationsRead() {
  const { data, error } = await supabase
    .from('lms_notifications')
    .update({ is_read: true })
    .eq('is_read', false)
    .select('id')

  if (error) throw error
  return data || []
}

export async function getCourseDocumentUrl(storagePath) {
  const { data, error } = await supabase.storage
    .from('course-documents')
    .createSignedUrl(storagePath, 300)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Could not create a secure document link.')
  return data.signedUrl
}

export async function fetchLmsData(authUser) {
  const { id: userId, email } = authUser
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, full_name, contact_number, college_program, year_level')
    .eq('id', userId)
    .single()

  if (profileError) throw profileError

  const role = profile.role
  let courses

  if (role === 'instructor') {
    const { data, error } = await supabase.rpc('get_instructor_courses')

    if (error) throw error
    courses = data.map((course) => ({
      id: course.course_id,
      title: course.course_title,
      description: course.course_description || '',
      joinCode: course.course_join_code,
      uploader: 'Your course',
      progress: 0,
      documents: [],
    }))
  } else {
    const { data, error } = await supabase
      .from('enrollments')
      .select('enrolled_at, course:courses!inner(id, title, description)')
      .eq('student_id', userId)
      .order('enrolled_at', { ascending: false })

    if (error) throw error
    courses = data
      .map((enrollment) => {
        const course = Array.isArray(enrollment.course)
          ? enrollment.course[0]
          : enrollment.course
        if (!course) return null
        return {
          id: course.id,
          title: course.title,
          description: course.description || '',
          uploader: 'Enrolled course',
          progress: 0,
          documents: [],
        }
      })
      .filter(Boolean)
  }

  const { data: presentations, error: presentationsError } = await supabase
    .from('presentations')
    .select('id, course_id, title, description, storage_path, created_at')
    .eq('kind', 'instructor_resource')
    .order('created_at', { ascending: false })

  if (presentationsError) throw presentationsError

  for (const course of courses) {
    course.documents = presentations
      .filter((document) => document.course_id === course.id)
      .map((document) => ({
        id: document.id,
        title: document.title,
        description: document.description || '',
        storagePath: document.storage_path,
        fileType: fileTypeFromPath(document.storage_path),
        uploadedAt: formatDate(document.created_at),
      }))
  }

  const { data: exerciseRecords, error: exercisesError } = await supabase
    .from('exercises')
    .select('id, course_id, title, description, due_at, is_published, created_at')
    .order('due_at', { ascending: true })

  if (exercisesError) throw exercisesError

  const { data: submissionRecords, error: submissionsError } = await supabase
    .from('submissions')
    .select('id, exercise_id, student_id, answer_text, storage_path, submitted_at')
    .order('submitted_at', { ascending: false })

  if (submissionsError) throw submissionsError

  const submitterIds = [...new Set(submissionRecords.map((submission) => submission.student_id))]
  let submitterProfiles = []
  if (submitterIds.length) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', submitterIds)

    if (error) throw error
    submitterProfiles = data
  }

  const submitterNames = new Map(
    submitterProfiles.map((submitter) => [submitter.id, submitter.full_name || 'Student'])
  )

  const taskRecordsWithSubmissions = exerciseRecords.map((task) => ({
    id: task.id,
    courseId: task.course_id,
    title: task.title,
    description: task.description || '',
    dueAt: task.due_at,
    isPublished: task.is_published,
    createdAt: task.created_at,
    submissions: submissionRecords
      .filter((submission) => submission.exercise_id === task.id)
      .map((submission) => ({
        id: submission.id,
        studentId: submission.student_id,
        studentName: submitterNames.get(submission.student_id) || 'Student',
        answerText: submission.answer_text || '',
        storagePath: submission.storage_path,
        submittedAt: submission.submitted_at,
      })),
  }))

  for (const course of courses) {
    course.tasks = taskRecordsWithSubmissions.filter((task) => task.courseId === course.id)
  }

  const { data: materials, error: materialsError } = await supabase
    .from('learning_materials')
    .select('id, uploaded_by, title, description, storage_path, created_at')
    .order('created_at', { ascending: false })

  if (materialsError) throw materialsError

  const notifications = await fetchTaskNotifications()

  return {
    role: formatRole(role),
    fullName: profile.full_name || '',
    contactNumber: profile.contact_number || '',
    program: profile.college_program || '',
    yearLevel: profile.year_level || '1st Year',
    courses,
    notifications,
    materials: materials.map((material) => ({
      id: material.id,
      title: material.title,
      description: material.description || '',
      fileType: fileTypeFromPath(material.storage_path),
      size: material.storage_path ? 'Shared file' : 'File not attached',
      storagePath: material.storage_path,
      uploadedBy: material.uploaded_by,
      createdAt: material.created_at,
      uploaderName: material.uploaded_by === userId
        ? profile.full_name || 'You'
        : 'Elevora member',
      uploaderEmail: material.uploaded_by === userId ? email || '' : '',
      uploaderRole: material.uploaded_by === userId ? formatRole(role) : 'Member',
      uploadedAt: formatDate(material.created_at),
    })),
  }
}
