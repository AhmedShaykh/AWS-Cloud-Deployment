from src.schemas import TaskCreate, TaskUpdate;
from fastapi.responses import JSONResponse;
from fastapi import APIRouter, Depends;
from sqlalchemy.orm import Session;
from src.database import getDb;
from src.models import Task;

router = APIRouter(prefix="/tasks", tags=["Tasks"]);

def taskToDict(task: Task):

    return { "id": task.id, "task": task.task, "complete": task.complete };

@router.get("")
def getTasks(db: Session = Depends(getDb)):

    tasks = db.query(Task).all();

    return JSONResponse(status_code=200, content=[taskToDict(task) for task in tasks]);

@router.get("/{id}")
def getTask(id: str, db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if not task:

        return JSONResponse(status_code=404, content={ "error": "Task Not Found" });

    return JSONResponse(status_code=200, content=taskToDict(task));

@router.post("")
def createTask(body: TaskCreate, db: Session = Depends(getDb)):

    task = Task(task=body.task, complete=body.complete);

    db.add(task);

    db.commit();

    db.refresh(task);

    return JSONResponse(status_code=201, content={ "message": "Task Created Successfully", "task": taskToDict(task) });

@router.put("/{id}")
def updateTask(id: str, body: TaskUpdate, db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if not task:

        return JSONResponse(status_code=404, content={ "error": "Task Not Found" });

    for key, value in body.model_dump(exclude_unset=True).items():

        setattr(task, key, value);

    db.commit();

    db.refresh(task);

    return JSONResponse(status_code=200, content={ "message": "Task Updated Successfully", "task": taskToDict(task) });

@router.delete("/{id}")
def deleteTask(id: str, db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if task:

        db.delete(task);

        db.commit();

    return JSONResponse(status_code=200, content={ "message": "Task Deleted Successfully" });