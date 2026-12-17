export interface DispatchedTask {
  id: string;
  title: string;
  schedule_type: string | null;
  next_run?: string | null;
}

export interface DispatchError {
  stage?: string;
  id?: string;
  error: string;
}
