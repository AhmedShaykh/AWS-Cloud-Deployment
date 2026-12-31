from src.schemas import TaskCreate, TaskUpdate;
from fastapi.responses import JSONResponse;
from fastapi import APIRouter, Depends;
from sqlalchemy.orm import Session;
from src.auth import authenticate;
from src.database import getDb;
from src.models import Task;

router = APIRouter(prefix="/tasks", tags=["Tasks"]);

def taskToDict(task: Task):

    return { 
        "id": task.id, 
        "userId": task.userId, 
        "task": task.task, 
        "complete": task.complete 
    };

@router.get("", summary="Get All Tasks")
def getTasks(user: dict = Depends(authenticate), db: Session = Depends(getDb)):

    tasks = db.query(Task).filter(Task.userId == user["sub"]).all();

    return JSONResponse(status_code=200, content=[taskToDict(task) for task in tasks]);

@router.get("/{id}", summary="Get Task")
def getTask(id: str, user: dict = Depends(authenticate), db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if not task or task.userId != user["sub"]:

        return JSONResponse(
            status_code=404, 
            content={ 
                "error": "Task Not Found!" 
            });

    return JSONResponse(status_code=200, content=taskToDict(task));

@router.post("", summary="Create Task")
def createTask(body: TaskCreate, user: dict = Depends(authenticate), db: Session = Depends(getDb)):

    task = Task(userId=user["sub"], task=body.task, complete=body.complete);

    db.add(task);

    db.commit();

    db.refresh(task);

    return JSONResponse(
        status_code=201, 
        content={ 
            "message": "Task Created Successfully", 
            "task": taskToDict(task) 
        });

@router.put("/{id}", summary="Update Task")
def updateTask(id: str, body: TaskUpdate, user: dict = Depends(authenticate), db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if not task or task.userId != user["sub"]:

        return JSONResponse(
            status_code=404, 
            content={ 
                "error": "Task Not Found!" 
            });

    for key, value in body.model_dump(exclude_unset=True).items():

        setattr(task, key, value);

    db.commit();

    db.refresh(task);

    return JSONResponse(
        status_code=200, 
        content={ 
            "message": "Task Updated Successfully", 
            "task": taskToDict(task) 
        });

@router.delete("/{id}", summary="Delete Task")
def deleteTask(id: str, user: dict = Depends(authenticate), db: Session = Depends(getDb)):

    task = db.get(Task, id);

    if not task or task.userId != user["sub"]:

        return JSONResponse(
            status_code=404, 
            content={ 
                "error": "Task Not Found!" 
            });

    db.delete(task);

    db.commit();

    return JSONResponse(
        status_code=200, 
        content={ 
            "message": "Task Deleted Successfully!" 
        });