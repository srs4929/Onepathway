"""Task-based progress shared by goal workspaces and tracking; milestone status stays explicit."""


def summarize(plan):
    milestones = plan.milestones
    tasks = [task for milestone in milestones for task in milestone.tasks]
    checked = sum(task.completed for task in tasks)
    return {
        "percentage": round(100 * checked / len(tasks), 1) if tasks else 0,
        "completed": sum(m.completed for m in milestones),
        "total": len(milestones),
        "completed_tasks": checked,
        "total_tasks": len(tasks),
    }
