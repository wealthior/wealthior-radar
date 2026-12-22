import { useState } from 'react';
import { avatarUrl } from '../../domain/links';
import { type Project, repositoryOf } from '../../domain/project';

interface AvatarProps {
  project: Pick<Project, 'name' | 'avatarId'>;
  large?: boolean;
}

/** The owner's GitHub avatar, or the first two letters of the repository if it cannot load. */
export function Avatar({ project, large = false }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  return (
    // Decorative: the project name is always next to it.
    <span className={large ? 'avatar big' : 'avatar'} aria-hidden="true">
      {failed || !project.avatarId ? (
        repositoryOf(project).slice(0, 2).toUpperCase()
      ) : (
        <img
          src={avatarUrl(project)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
