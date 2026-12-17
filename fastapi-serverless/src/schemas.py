from pydantic import BaseModel, StrictBool, StrictStr, field_validator, model_validator;
from typing import Optional;

class TaskCreate(BaseModel):

    task: StrictStr;

    complete: StrictBool = False;

    @field_validator("task")
    @classmethod
    def validateTask(cls, value):

        if not value.strip():

            raise ValueError("Task Is Required!");

        return value.strip();

class TaskUpdate(BaseModel):

    task: Optional[StrictStr] = None;

    complete: Optional[StrictBool] = None;

    @field_validator("task")
    @classmethod
    def validateTask(cls, value):

        if value is None or not value.strip():

            raise ValueError("Task Must Be A Non-Empty String!");

        return value.strip();

    @field_validator("complete")
    @classmethod
    def validateComplete(cls, value):

        if value is None:

            raise ValueError("Complete Must Be True Or False!");

        return value;

    @model_validator(mode="after")
    def validateBody(self):

        if not self.model_fields_set:

            raise ValueError("Task Or Complete Is Required!");

        return self;