export interface AssignmentInstructions {
  text: string;
  audioDataUrl: string;
  audioFileName?: string;
}

const AUDIO_PREFIX = 'campus-os-assignment:';

export function encodeAssignmentInstructions(value: AssignmentInstructions) {
  if (!value.audioDataUrl) return value.text.trim() || undefined;
  return `${AUDIO_PREFIX}${JSON.stringify(value)}`;
}

export function decodeAssignmentInstructions(value: string | null | undefined): AssignmentInstructions {
  if (!value?.startsWith(AUDIO_PREFIX)) return { text: value || '', audioDataUrl: '', audioFileName: '' };
  try {
    const parsed = JSON.parse(value.slice(AUDIO_PREFIX.length)) as Partial<AssignmentInstructions>;
    return {
      text: typeof parsed.text === 'string' ? parsed.text : '',
      audioDataUrl: typeof parsed.audioDataUrl === 'string' ? parsed.audioDataUrl : '',
      audioFileName: typeof parsed.audioFileName === 'string' ? parsed.audioFileName : '',
    };
  } catch {
    return { text: value, audioDataUrl: '', audioFileName: '' };
  }
}

export function studentClassLabel(student: { grade?: string | null; class_name?: string | null; student_id?: string | null }) {
  if (student.grade || student.class_name) {
    return [student.grade, student.class_name].filter(Boolean).join(' · ');
  }
  const id = student.student_id || '';
  const inferred = /IOT/i.test(id) ? 'IoT' : /CIVIL/i.test(id) ? 'Civil' : /CSE/i.test(id) ? 'CSE' : '';
  return inferred ? `${inferred} class` : 'Class not set';
}
