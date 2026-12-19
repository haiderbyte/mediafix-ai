import { EventEmitter } from "node:events";

export type TaskStatus = "pending" | "downloading" | "completed" | "failed";

export interface DownloadTask {
  id: string;
  url: string;
  format: "video" | "audio";
  status: TaskStatus;
  progress: number;
  error?: string;
  filename?: string;
  filePath?: string;
  createdAt: number;
}

class TaskManager extends EventEmitter {
  private tasks = new Map<string, DownloadTask>();
  private active = 0;
  private readonly concurrency = 2;
  private queue: Array<() => Promise<void>> = [];

  addTask(id: string, url: string, format: "video" | "audio") {
    const task: DownloadTask = { id, url, format, status: "pending", progress: 0, createdAt: Date.now() };
    this.tasks.set(id, task);
    return task;
  }

  updateTask(id: string, update: Partial<DownloadTask>) {
    const task = this.tasks.get(id);
    if (!task) return;
    const next = { ...task, ...update };
    this.tasks.set(id, next);
    this.emit("updated", next);
  }

  getTask(id: string) { return this.tasks.get(id); }

  getTasks() {
    return Array.from(this.tasks.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  enqueue(work: () => Promise<void>) {
    this.queue.push(work);
    void this.drain();
  }

  private async drain() {
    while (this.active < this.concurrency && this.queue.length) {
      const work = this.queue.shift();
      if (!work) return;
      this.active += 1;
      void work().finally(() => { this.active -= 1; void this.drain(); });
    }
  }
}

export const taskManager = new TaskManager();
