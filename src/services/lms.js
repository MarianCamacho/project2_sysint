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

export async function joinCourse(code) {
  const { data, error } = await supabase.rpc('join_course', {
    requested_code: code.trim(),
  })

  if (error) throw error
  if (!data?.[0]) throw new Error('The course was not joined.')
  return data[0]
}

export async function uploadCourseDocument({ courseId, file, title, description = '' }) {
  if (!file) throw new Error('Choose a document to upload.')
  if (!title.trim() || title.trim().length > 200) {
    throw new Error('Document title must contain 1 to 200 characters.')
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  const contentType = documentMimeTypes[extension]
  if (!contentType) {
    throw new Error('Choose a PDF, PowerPoint, Word document, JPG, or PNG file.')
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError
  if (!authData.user) throw new Error('Sign in before uploading a course document.')

  const storagePath = `${courseId}/${authData.user.id}/${crypto.randomUUID()}.${extension}`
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

  const { data: materials, error: materialsError } = await supabase
    .from('learning_materials')
    .select('id, uploaded_by, title, description, storage_path, created_at')
    .order('created_at', { ascending: false })

  if (materialsError) throw materialsError

  return {
    role: formatRole(role),
    fullName: profile.full_name || '',
    contactNumber: profile.contact_number || '',
    program: profile.college_program || '',
    yearLevel: profile.year_level || '1st Year',
    courses,
    materials: materials.map((material) => ({
      id: material.id,
      title: material.title,
      description: material.description || '',
      fileType: fileTypeFromPath(material.storage_path),
      size: material.storage_path ? 'File storage pending' : 'File not attached',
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
