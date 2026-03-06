# Import models here so SQLAlchemy can register them for Base.metadata.create_all
from app.models.user import User  # noqa: F401
from app.models.project import Project, ProjectPage, TakeoffItem  # noqa: F401
